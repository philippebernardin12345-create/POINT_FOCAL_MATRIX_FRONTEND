import { useState } from "react";
import Web3Registration from "./Web3Registration";
import Web3SignIn from "./Web3SignIn";
import { registerMatrixWallet } from "../lib/web3Registration";
import { supabase } from "../lib/supabase";

// Isolated preview only. Parent supplies a fresh Turnstile token and resets
// the widget after every attempt. Never mount the financial dashboard here.
export default function Web3PreviewGate({ captchaToken, resetCaptcha }: {
  captchaToken: string;
  resetCaptcha: () => void;
}) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [message, setMessage] = useState("");
  return <section>
    <button type="button" onClick={() => { setMessage(""); setMode(mode === "register" ? "login" : "register"); }}>
      {mode === "register" ? "Déjà membre ? Se connecter" : "Créer un compte"}
    </button>
    {mode === "register" ? <Web3Registration register={async details => {
      try {
        await registerMatrixWallet(details, captchaToken);
        setMessage("Profil confirmé. Accès au tableau de bord non activé dans cet aperçu.");
      } finally { resetCaptcha(); }
    }} /> : <Web3SignIn onAuthenticated={() => {
      setMessage("Signature reçue. Vérification du profil encore nécessaire.");
      void supabase?.auth.signOut({ scope: "local" });
    }} />}
    {message && <p role="status">{message}</p>}
  </section>;
}
