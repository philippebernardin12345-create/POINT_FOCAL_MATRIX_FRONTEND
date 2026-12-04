import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
type AuthMode = "signup" | "login";

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signup");
  const [step, setStep] = useState<"details" | "otp">("details");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sponsor, setSponsor] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false); }
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; authListener.subscription.unsubscribe(); };
  }, []);

  const sendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(""); setMessage("");
    const normalizedEmail = email.trim().toLowerCase();
    if (mode === "signup" && !/^0x[a-fA-F0-9]{40}$/.test(walletAddress.trim())) {
      setError("Adresse USDT BEP-20 invalide : elle doit commencer par 0x et contenir exactement 42 caractères.");
      setBusy(false);
      return;
    }
    const options = mode === "signup"
      ? { shouldCreateUser: true, data: { display_name: name.trim(), wallet_address: walletAddress.trim(), wallet_network: "BEP-20", ...(sponsor.trim() ? { sponsor_code: sponsor.trim().toUpperCase() } : {}) } }
      : { shouldCreateUser: false };
    const { error: authError } = await supabase.auth.signInWithOtp({ email: normalizedEmail, options });
    if (authError) setError(mode === "login" ? "Connexion impossible. Vérifiez l'adresse ou choisissez Inscription." : authError.message);
    else { setEmail(normalizedEmail); setStep("otp"); setMessage("Un code à usage unique a été envoyé à votre adresse e-mail."); }
    setBusy(false);
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(""); setMessage("");
    const { data, error: authError } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type: "email" });
    if (authError) setError("Code invalide ou expiré. Vérifiez-le ou demandez-en un nouveau.");
    else { setSession(data.session); setMessage("Connexion réussie."); }
    setBusy(false);
  };

  const resend = async () => {
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: authError } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: mode === "signup" } });
    if (authError) setError(authError.message); else setMessage("Un nouveau code vient d'être envoyé.");
    setBusy(false);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut(); setSession(null); setMode("login"); setStep("details");
  };

  if (loading) return <div className="auth-loading">Vérification de votre session…</div>;
  if (session) return <><div className="session-strip"><span>Connecté : <strong>{session.user.email}</strong></span><button onClick={signOut}>Se déconnecter</button></div>{children}</>;
  if (!isSupabaseConfigured || !supabase) return <main className="auth-screen"><section className="auth-card"><div className="auth-brand">PF<span>M</span></div><div className="eyebrow">CONFIGURATION REQUISE</div><h1>Connexion à POINT FOCAL MATRIX</h1><p>Ajoutez les variables VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans les paramètres de déploiement du frontend. N'utilisez jamais une clé service_role dans le navigateur.</p></section></main>;

  return <main className="auth-screen"><section className="auth-card">
    <div className="auth-brand">PF<span>M</span></div><div className="eyebrow">ESPACE MEMBRE · BNB SMART CHAIN</div>
    <h1>{step === "otp" ? "Vérifiez votre e-mail" : "Bienvenue dans votre espace"}</h1>
    <p className="auth-intro">{step === "otp" ? <>Saisissez le code envoyé à <strong>{email}</strong>.</> : "Accédez à votre parcours avec votre adresse e-mail."}</p>
    {step === "details" && <>
      <div className="auth-tabs"><button className={mode === "signup" ? "selected" : ""} onClick={() => {setMode("signup");setError("");setMessage("");}}>Inscription</button><button className={mode === "login" ? "selected" : ""} onClick={() => {setMode("login");setError("");setMessage("");}}>Connexion</button></div>
      <form onSubmit={sendCode} className="auth-form">
        {mode === "signup" && <><label>Nom d'affichage<input value={name} onChange={e=>setName(e.target.value)} placeholder="Votre nom" maxLength={80} required /></label><label>Code du parrain <span className="optional">(facultatif pour la racine)</span><input value={sponsor} onChange={e=>setSponsor(e.target.value.toUpperCase())} placeholder="8 caractères" maxLength={8} /></label><label>Adresse USDT (BNB Smart Chain · BEP-20)<input value={walletAddress} onChange={e=>setWalletAddress(e.target.value.trim())} placeholder="0x…" autoComplete="off" spellCheck={false} minLength={42} maxLength={42} pattern="0x[0-9a-fA-F]{40}" title="Saisissez une adresse BEP-20 de 42 caractères : 0x suivi de 40 caractères hexadécimaux." required /></label><p className="auth-intro">Adresse obligatoire : 42 caractères au total, commençant par 0x.</p></>}
        <label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" required /></label>
        <button className="auth-submit" disabled={busy}>{busy ? "Veuillez patienter…" : "Recevoir mon code"}</button>
      </form>
    </>}
    {step === "otp" && <form onSubmit={verifyCode} className="auth-form">
      <label>Code de vérification<input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required /></label>
      <button className="auth-submit" disabled={busy || code.length!==6}>{busy ? "Vérification…" : "Valider et accéder à mon espace"}</button>
      <button type="button" className="auth-secondary" onClick={resend} disabled={busy}>Renvoyer le code</button>
      <button type="button" className="auth-back" onClick={()=>{setStep("details");setCode("");setError("");setMessage("");}}>Changer d'adresse e-mail</button>
    </form>}
    {error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="auth-message" role="status">{message}</div>}
    <div className="auth-footnote">Connexion sans mot de passe · Code personnel à usage unique</div>
  </section></main>;
}
