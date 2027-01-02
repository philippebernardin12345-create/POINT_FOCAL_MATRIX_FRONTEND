import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { signInWithMatrixWallet, type Provider } from "../lib/web3Auth";

export default function Web3SignIn({ onAuthenticated, getWallet }: { onAuthenticated: (session: Session) => void; getWallet?: () => Promise<Provider> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const session = await signInWithMatrixWallet(await getWallet?.());
      onAuthenticated(session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="auth-card">
    <div className="auth-brand">PF<span>M</span></div>
    <div className="eyebrow">BNB SMART CHAIN</div>
    <h1>Connexion par portefeuille</h1>
    <p className="auth-intro">Ouvrez Matrix dans le navigateur DApp de votre portefeuille, sélectionnez BNB Smart Chain et confirmez la signature.</p>
    <button type="button" className="auth-submit" disabled={busy} onClick={connect}>{busy ? "Signature en attente…" : "Connecter mon portefeuille"}</button>
    {error && <div className="auth-error" role="alert">{error}</div>}
    <p className="auth-footnote">Aucun paiement, aucun frais de gaz, aucune autorisation de transfert pour cette connexion.</p>
  </section>;
}
