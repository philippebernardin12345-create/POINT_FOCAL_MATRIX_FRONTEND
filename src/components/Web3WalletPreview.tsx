import { useState } from "react";
import Web3PreviewGate from "./Web3PreviewGate";
import { connectMatrixWallet } from "../lib/matrixWalletConnect";

export default function Web3WalletPreview({ siteKey, projectId }: { siteKey: string; projectId: string }) {
  const [method, setMethod] = useState<"direct" | "walletconnect" | null>(null);
  if (!method) return <section>
    <h1>Matrix Point Focal — aperçu Web3</h1>
    <button type="button" onClick={() => setMethod("direct")}>Navigateur DApp du portefeuille</button>
    <button type="button" disabled={!projectId.trim()} onClick={() => setMethod("walletconnect")}>WalletConnect</button>
    {!projectId.trim() && <p>WalletConnect non configuré.</p>}
  </section>;
  return <Web3PreviewGate siteKey={siteKey} getWallet={method === "walletconnect" ? () => connectMatrixWallet(projectId) : undefined}/>;
}
