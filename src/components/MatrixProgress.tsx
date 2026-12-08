import { useEffect, useState } from "react";
import { BrowserProvider, Contract, type Eip1193Provider } from "ethers";

const PROFILE_ABI = [
  "function entries(address wallet) view returns (bytes32)",
  "function phaseProgress(address member) view returns (uint8 stars, uint256 remaining, bool eligibleN5, bool eligibleN9)"
];

type Progress = { stars: number; remaining: number; eligibleN5: boolean; eligibleN9: boolean };

export default function MatrixProgress({ accessToken }: { accessToken: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_MATRIX_API_URL?.replace(/\/+$/, "");
    const address = import.meta.env.VITE_MATRIX_N1_TESTNET_CONTRACT;
    if (!apiUrl) return;

    const abort = new AbortController();
    let running = false;

    async function refresh() {
      if (running) return;
      running = true;
      try {
        const response = await fetch(apiUrl + "/platform-link/matrix-progress", {
          headers: { Authorization: "Bearer " + accessToken },
          redirect: "error",
          signal: abort.signal
        });
        const result = await response.json();
        if (!response.ok || result.success !== true || abort.signal.aborted) return;

        const { wallet, registeredAccounts } = result.data;
        setCount(typeof registeredAccounts === "number" ? registeredAccounts : null);
        const injected = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
        if (!injected || !address || !/^0x[0-9a-f]{40}$/i.test(String(wallet))) {
          setProgress(null);
          return;
        }
        const provider = new BrowserProvider(injected);
        if ((await provider.getNetwork()).chainId !== 97n) {
          if (!abort.signal.aborted) setProgress(null);
          return;
        }
        const contract = new Contract(address, PROFILE_ABI, provider);
        if (BigInt(await contract.entries(wallet)) === 0n) {
          if (!abort.signal.aborted) setProgress(null);
          return;
        }
        const [stars, remaining, eligibleN5, eligibleN9] = await contract.phaseProgress(wallet);
        if (!abort.signal.aborted) {
          setProgress({ stars: Number(stars), remaining: Number(remaining), eligibleN5, eligibleN9 });
        }
      } catch {
        if (!abort.signal.aborted) setProgress(null);
      } finally {
        running = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => { abort.abort(); window.clearInterval(timer); };
  }, [accessToken]);

  if (count === null && !progress) return null;
  return (
    <section aria-label="Progression Matrix" className="auth-card">
      {progress && <>
        <h2>Progression Matrix</h2>
        <p aria-label={`${progress.stars} étoile${progress.stars > 1 ? "s" : ""}`}>{"⭐".repeat(progress.stars)}</p>
        {!progress.eligibleN5 && <p>{progress.remaining} invitations validées restantes pour être éligible au N5.</p>}
        {progress.eligibleN5 && progress.stars < 2 && <p>Félicitations, tu as atteint le seuil d’invitations pour la deuxième étoile.</p>}
        {progress.eligibleN5 && !progress.eligibleN9 && <p>{progress.remaining} invitations validées restantes pour être éligible au N9.</p>}
        {progress.eligibleN9 && progress.stars < 3 && <p>Félicitations, tu as atteint le seuil d’invitations pour la troisième étoile.</p>}
      </>}
      {count !== null && <p>{count.toLocaleString("fr-FR")} comptes inscrits</p>}
    </section>
  );
}
