import { useState } from "react";
import { BrowserProvider, Contract, parseEther, type Eip1193Provider } from "ethers";

const ENTRY_ABI = [
  "function enterN1(bytes32 memberReference, address invitedBy, (uint256 deadline, uint8 v, bytes32 r, bytes32 s) proof) payable",
  "function entries(address wallet) view returns (bytes32)"
];

const apiUrl = import.meta.env.VITE_MATRIX_API_URL?.replace(/\/+$/, "");
const configuredContract = import.meta.env.VITE_MATRIX_N1_TESTNET_CONTRACT?.toLowerCase();
const addressPattern = /^0x[0-9a-f]{40}$/i;

export default function MatrixN1Testnet({ accessToken }: { accessToken: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [submittedHash, setSubmittedHash] = useState("");

  if (!apiUrl || !configuredContract || !addressPattern.test(configuredContract)) return null;

  async function enter() {
    if (busy || submittedHash) return;
    setBusy(true);
    setMessage("");

    try {
      const injected = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
      if (!injected) throw new Error("Ouvre Matrix dans le navigateur de ton portefeuille compatible.");
      const provider = new BrowserProvider(injected);
      if ((await provider.getNetwork()).chainId !== 97n) {
        throw new Error("Sélectionne BNB Smart Chain Testnet dans ton portefeuille.");
      }

      const signer = await provider.getSigner();
      const wallet = (await signer.getAddress()).toLowerCase();

      const response = await fetch(apiUrl + "/platform-link/n1-invitation-proof", {
        method: "POST",
        redirect: "error",
        headers: { Authorization: "Bearer " + accessToken }
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        throw new Error("Autorisation N1 indisponible. Vérifie ton invitation et ta connexion Matrix.");
      }

      const data = result.data;
      if (data?.chainId !== 97 || String(data.contract).toLowerCase() !== configuredContract) {
        throw new Error("Le contrat de test renvoyé par le serveur ne correspond pas à celui configuré.");
      }
      if (String(data.wallet).toLowerCase() !== wallet) {
        throw new Error("Connecte le portefeuille enregistré lors de ton inscription Matrix.");
      }

      const contract = new Contract(configuredContract!, ENTRY_ABI, signer);
      const existing = await contract.entries(wallet);
      if (BigInt(existing) !== 0n) {
        setMessage("L’entrée N1 est déjà enregistrée pour ce portefeuille.");
        return;
      }

      const tx = await contract.enterN1(data.memberReference, data.invitedBy, data.proof, {
        value: parseEther("0.002")
      });
      setSubmittedHash(tx.hash);
      setMessage("Transaction envoyée. En attente de confirmation…");
      const receipt = await tx.wait();
      if (receipt?.status !== 1) {
        setSubmittedHash("");
        throw new Error("La transaction N1 a échoué.");
      }
      setMessage("Entrée N1 confirmée sur le réseau de test.");
    } catch (error) {
      if ((error as { receipt?: { status?: number } })?.receipt?.status === 0) setSubmittedHash("");
      setMessage(error instanceof Error ? error.message : "Impossible de terminer l’entrée N1.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card" aria-label="Entrée N1 de test">
      <h2>Entrée N1 de test</h2>
      <p>Connecte ton portefeuille d’inscription sur BNB Smart Chain Testnet.</p>
      <button className="auth-submit" type="button" onClick={enter} disabled={busy || Boolean(submittedHash)}>
        {busy ? "Veuillez patienter…" : "Payer 0,002 BNB de test"}
      </button>
      {message && <p role="status">{message}</p>}
      {submittedHash && <small>Transaction {submittedHash}</small>}
    </section>
  );
}
