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
  return <section>
    <button type="button" disabled={registering} onClick={() => { setMessage(""); resetCaptcha(); setMode(mode === "register" ? "login" : "register"); }}>
      {mode === "register" ? "Déjà membre ? Se connecter" : "Créer un compte"}
    </button>
    {mode === "register" && <Web3Turnstile key={captchaVersion} siteKey={siteKey} onToken={setCaptchaToken}/>}
    {mode === "register" ? <Web3Registration register={async details => {
      setRegistering(true);
      setMessage("");
      try {
        if (!captchaToken) throw new Error("Terminez la vérification de sécurité.");
        await registerMatrixWallet(details, captchaToken, await getWallet?.());
        setMessage("Profil confirmé. Accès au tableau de bord non activé dans cet aperçu.");
      } finally { resetCaptcha(); setRegistering(false); }
    }} /> : <Web3SignIn getWallet={getWallet} onAuthenticated={() => {
      setMessage("Signature reçue. Vérification du profil encore nécessaire.");
      void supabase?.auth.signOut({ scope: "local" });
    }} />}
    {message && <p role="status">{message}</p>}
  </section>;
}
