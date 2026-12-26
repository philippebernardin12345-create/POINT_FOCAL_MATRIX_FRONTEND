import { useState } from "react";
import Web3Registration from "./Web3Registration";
import Web3SignIn from "./Web3SignIn";
import Web3Turnstile from "./Web3Turnstile";
import { registerMatrixWallet } from "../lib/web3Registration";
import type { Provider } from "../lib/web3Auth";
import { supabase } from "../lib/supabase";

// Isolated preview only. Parent supplies a fresh Turnstile token and resets
// the widget after every attempt. Never mount the financial dashboard here.
export default function Web3PreviewGate({ siteKey, getWallet }: { siteKey: string; getWallet?: () => Promise<Provider> }) {
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaVersion, setCaptchaVersion] = useState(0);
  function resetCaptcha() { setCaptchaToken(""); setCaptchaVersion(v => v + 1); }
  const [mode, setMode] = useState<"register" | "login">("register");
  const [message, setMessage] = useState("");
  const [registering, setRegistering] = useState(false);
  const [diagnosticSession, setDiagnosticSession] = useState(false);
  return <section>
    <button type="button" disabled={registering || diagnosticSession} onClick={() => { setMessage(""); resetCaptcha(); setMode(mode === "register" ? "login" : "register"); }}>
      {mode === "register" ? "Déjà membre ? Se connecter" : "Créer un compte"}
    </button>
    {mode === "register" && <Web3Turnstile key={captchaVersion} siteKey={siteKey} onToken={setCaptchaToken}/>}
    {mode === "register" ? <Web3Registration captchaReady={Boolean(captchaToken)} register={async details => {
      if (!captchaToken) throw new Error("Terminez la vérification de sécurité.");
      setRegistering(true);
      setMessage("");
      try {
        await registerMatrixWallet(details, captchaToken, await getWallet?.());
        setMessage("Profil confirmé. Accès au tableau de bord non activé dans cet aperçu.");
      } finally { resetCaptcha(); setRegistering(false); }
    }} /> : !diagnosticSession && <Web3SignIn getWallet={getWallet} onAuthenticated={() => {
      setDiagnosticSession(true);
      setMessage("Signature reçue. Session de diagnostic ouverte. Aucun accès financier.");
    }} />}
    {diagnosticSession && <button type="button" onClick={async () => {
      const result = await supabase?.auth.signOut({ scope: "local" });
      if (!result || result.error) { setMessage("Déconnexion non confirmée. Réessayez."); return; }
      setDiagnosticSession(false);
      setMessage("Session de diagnostic fermée.");
    }}>Fermer la session de test</button>}
    {message && <p role="status">{message}</p>}
  </section>;
}
