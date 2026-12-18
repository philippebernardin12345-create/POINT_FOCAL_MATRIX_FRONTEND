import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type GasStatus = {
  chainId: 97;
  block: number;
  balanceWei: string;
  reserveWei: string;
  pendingSurplusWei: string;
  availableWei: string;
  lastReportPeriod: string;
  funding: { from: string; to: string; data: string };
};

type WalletProvider = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };
const api = import.meta.env.VITE_MATRIX_API_URL?.replace(/\/$/, "");

function toWei(value: string) {
  const [whole, fraction = ""] = value.trim().replace(",", ".").split(".");
  if (!/^\d+(?:[.,]\d{1,18})?$/.test(value.trim()) || !whole) throw new Error("Montant invalide.");
  const result = BigInt(whole) * 10n ** 18n + BigInt(fraction.padEnd(18, "0"));
  if (result === 0n) throw new Error("Le montant doit être positif.");
  return result;
}

function formatBNB(wei: string) {
  const digits = wei.padStart(19, "0");
  const fraction = digits.slice(-18).replace(/0+$/, "");
  return digits.slice(0, -18) + (fraction ? "," + fraction : "") + " tBNB";
}

export default function GasBufferPanel() {
  const [status, setStatus] = useState<GasStatus | null>(null);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase || !api) return;
    const client = supabase;
    let stopped = false;
    let loading = false;
    let controller: AbortController | undefined;
    async function refresh() {
      if (stopped || loading || document.hidden) return;
      loading = true;
      controller = new AbortController();
      try {
        const { data: { session } } = await client.auth.getSession();
        if (stopped) return;
        if (!session) {
          setStatus(null);
          return;
        }
        const response = await fetch(api + "/api/automation/gas", {
          headers: { Authorization: "Bearer " + session.access_token },
          signal: controller.signal,
        });
        if (stopped) return;
        const payload = response.ok ? await response.json() : null;
        if (!stopped) setStatus(payload?.success === true ? payload.data : null);
      } catch {
        if (!stopped) setStatus(null);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  async function fund() {
    if (!status || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const value = toWei(amount);
      const wallet = (window as Window & { ethereum?: WalletProvider }).ethereum;
      if (!wallet) throw new Error("Ouvre Matrix dans un navigateur connecté à ton portefeuille.");
      const accounts = await wallet.request({ method: "eth_requestAccounts" }) as string[];
      if (accounts[0]?.toLowerCase() !== status.funding.from.toLowerCase()) {
        throw new Error("Sélectionne le portefeuille de la trésorerie de test.");
      }
      const network = await wallet.request({ method: "eth_chainId" });
      if (network !== "0x61") throw new Error("Sélectionne BNB Smart Chain Testnet (97).");
      const hash = await wallet.request({
        method: "eth_sendTransaction",
        params: [{ ...status.funding, value: "0x" + value.toString(16) }],
      });
      setMessage("Transaction envoyée. Le solde sera actualisé après confirmation. " + String(hash));
      setAmount("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d’envoyer la transaction.");
    } finally {
      setBusy(false);
    }
  }

  if (!status) return null;
  return (
    <section aria-labelledby="matrix-gas-title">
      <h2 id="matrix-gas-title">Tampon gaz · Testnet</h2>
      <dl>
        <dt>Solde confirmé</dt><dd>{formatBNB(status.balanceWei)}</dd>
        <dt>Réserve</dt><dd>{formatBNB(status.reserveWei)}</dd>
        <dt>Surplus à distribuer</dt><dd>{formatBNB(status.pendingSurplusWei)}</dd>
        <dt>Disponible</dt><dd>{formatBNB(status.availableWei)}</dd>
      </dl>
      <form onSubmit={(event) => { event.preventDefault(); void fund(); }}>
        <label>Montant en tBNB <input required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <button disabled={busy} type="submit">Approvisionner le tampon</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
