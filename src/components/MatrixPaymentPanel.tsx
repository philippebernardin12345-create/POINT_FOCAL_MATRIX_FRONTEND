import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Pending = { id: number; address: string; payment: { from: string; to: string; data: string; value: string } };
type Notice = { id: number; kind: string; joinPointFocal: boolean };
type WalletProvider = { request(input: { method: string; params?: unknown[] }): Promise<unknown> };
const api = import.meta.env.VITE_MATRIX_API_URL?.replace(/\/$/, "");

function storageKey(member: string, id: number) {
  return "matrix-km-payment:" + member + ":" + id;
}

export default function MatrixPaymentPanel() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [userId, setUserId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(path: string, token: string, body?: object) {
    const response = await fetch(api + "/api/platform-link" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.code ?? result.error ?? "Service indisponible");
    return result;
  }

  useEffect(() => {
    if (!supabase || !api) return;
    const client = supabase;
    let stopped = false;
    let loading = false;
    async function refresh() {
      if (stopped || loading || document.hidden) return;
      loading = true;
      try {
        const { data: { session } } = await client.auth.getSession();
        if (stopped) return;
        setUserId(session?.user.id ?? "");
        if (!session) {
          setPending(null);
          setNotices([]);
          return;
        }
        const token = session.access_token;
        let current: Pending | null = null;
        try {
          current = (await request("/km/next", token)).data;
          if (current) {
            const key = storageKey(session.user.id, current.id);
            const hash = localStorage.getItem(key);
            if (hash) {
              const result = await request("/km/confirm", token, { id: current.id, transactionHash: hash });
              if (result.success) {
                localStorage.removeItem(key);
                current = (await request("/km/next", token)).data;
                if (!stopped) setMessage("Paiement N1 confirmé.");
              }
            }
          }
        } catch {
          // Keep the known payment on screen if a submitted transaction is still pending.
        }
        const updates = await request("/payment-notifications", token).catch(() => null);
        if (!stopped) {
          setPending(current);
          setNotices(updates?.data ?? []);
        }
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  async function submit(action: "queue" | "pay") {
    if (!supabase || !api || busy) return;
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Connecte-toi à Matrix.");
      if (action === "queue") {
        await request("/km/queue", session.access_token, {});
        setMessage("Ton dossier est dans la file de ton KM.");
        return;
      }
      const latest = (await request("/km/next", session.access_token)).data as Pending | null;
      if (!latest || latest.id !== pending?.id) throw new Error("Le dossier courant a changé.");
      const key = storageKey(session.user.id, latest.id);
      if (localStorage.getItem(key)) throw new Error("Cette transaction attend déjà sa confirmation.");
      const wallet = (window as Window & { ethereum?: WalletProvider }).ethereum;
      if (!wallet) throw new Error("Ouvre Matrix dans un navigateur connecté à ton portefeuille.");
      const accounts = await wallet.request({ method: "eth_requestAccounts" }) as string[];
      if (accounts[0]?.toLowerCase() !== latest.payment.from) throw new Error("Sélectionne le portefeuille de ton profil KM.");
      if (await wallet.request({ method: "eth_chainId" }) !== "0x61") throw new Error("Sélectionne BNB Smart Chain Testnet (97).");
      const hash = await wallet.request({ method: "eth_sendTransaction", params: [latest.payment] });
      localStorage.setItem(key, String(hash));
      setMessage("Transaction envoyée. Le dossier suivant apparaîtra après confirmation.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible de traiter le paiement.");
    } finally {
      setBusy(false);
    }
  }

  if (!userId) return null;
  return (
    <section aria-labelledby="matrix-payments-title">
      <h2 id="matrix-payments-title">Paiements et notifications · Testnet</h2>
      {pending ? (
        <>
          <p>Paiement en attente vers <code>{pending.address}</code></p>
          <button disabled={busy || Boolean(localStorage.getItem(storageKey(userId, pending.id)))} onClick={() => void submit("pay")}>
            Payer 0,002 tBNB
          </button>
        </>
      ) : (
        <button disabled={busy} onClick={() => void submit("queue")}>Demander le financement KM</button>
      )}
      <p role="status">{message}</p>
      {notices.map((notice) => (
        <div key={notice.id}>
          <p>{notice.kind === "km_sponsor" ? "Paiement KM confirmé."
            : notice.kind === "km_member" ? "Ton entrée N1 a été financée par ton KM."
            : notice.kind === "surplus_root" ? "Le remboursement D1 a été crédité à la racine."
            : "Ton entrée N1 a été financée par le surplus gaz."}</p>
          {notice.joinPointFocal && <a href="https://pointfocalapp.com">Joindre gratuitement Point Focal</a>}
        </div>
      ))}
    </section>
  );
}
