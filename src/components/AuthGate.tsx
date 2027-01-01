import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

type AuthMode = "signup" | "login" | "forgot" | "update" | "confirm" | "resend";

const WALLET_REGEX = /^0x[0-9a-fA-F]{40}$/;

/**
 * Nettoie et corrige une adresse BEP-20 / EVM :
 * - supprime espaces et caractères invisibles
 * - corrige Ox / 0X en 0x
 * - remplace O/o (et homoglyphes) par 0
 * - remplace I/l/| par 1
 */
function normalizeWalletAddress(raw: string): string {
  return raw
    .replace(/[\s\u200B-\u200D\uFEFF]/g, "")
    .replace(/^[Oo0][Xx×]/i, "0x")
    .replace(/[OoΟοОоＯｏ]/g, "0")
    .replace(/[Il|｜]/g, "1");
}

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signup");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sponsor, setSponsor] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false); }
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") {
        setMode("update");
        setError("");
        setMessage("Choisissez votre nouveau mot de passe.");
      }
    });
    return () => { alive = false; authListener.subscription.unsubscribe(); };
  }, []);

  const clearFeedback = () => { setError(""); setMessage(""); };

  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    clearFeedback();

    const normalizedEmail = email.trim().toLowerCase();
    const wallet = normalizeWalletAddress(walletAddress);

    // Synchronise l'affichage avec l'adresse normalisée
    if (wallet !== walletAddress) {
      setWalletAddress(wallet);
    }

    if (!WALLET_REGEX.test(wallet)) {
      setError(
        "Adresse USDT BEP-20 invalide : elle doit commencer par 0x et contenir exactement 42 caractères hexadécimaux (0-9, a-f). " +
        "Les lettres O/o ont été automatiquement remplacées par le chiffre 0."
      );
      return;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          display_name: name.trim(),
          wallet_address: wallet,
          wallet_network: "BEP-20",
          ...(sponsor.trim() ? { sponsor_code: sponsor.trim().toUpperCase() } : {}),
        },
      },
    });

    if (authError) {
      setError(authError.message);
    } else if (data.session) {
      setSession(data.session);
      setMessage("Inscription confirmée. Bienvenue dans POINT FOCAL MATRIX.");
    } else {
      setEmail(normalizedEmail);
      setMode("confirm");
      setPassword("");
      setConfirmPassword("");
    }
    setBusy(false);
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    clearFeedback();
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (authError?.code === "email_not_confirmed") {
      setError("Votre adresse e-mail doit être confirmée. Vous pouvez renvoyer le lien de confirmation.");
    } else if (authError?.code === "invalid_credentials") {
      setError("Adresse e-mail ou mot de passe incorrect.");
    } else if (authError) {
      setError(authError.message);
    } else if (data.session) {
      setSession(data.session);
    }
    setBusy(false);
  };

  const handleResendConfirmation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || busy) return;
    clearFeedback();
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (authError?.status === 429) {
        setError("Veuillez patienter avant de demander un autre lien.");
      } else if (authError) {
        setError("Le lien de confirmation n’a pas pu être envoyé. Réessayez dans quelques instants.");
      } else {
        setMessage("Si un compte attend une confirmation à cette adresse, vous recevrez un nouveau lien. Vérifiez aussi vos courriers indésirables.");
      }
    } catch {
      setError("Le lien de confirmation n’a pas pu être envoyé. Réessayez dans quelques instants.");
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    clearFeedback();
    setBusy(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}/?auth=recovery` },
    );
    if (authError) setError(authError.message);
    else setMessage("Si cette adresse correspond à un compte, un e-mail de récupération va être envoyé. Ouvrez le lien pour choisir un nouveau mot de passe.");
    setBusy(false);
  };

  const handleUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    clearFeedback();
    if (password.length < 8) {
      setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    const { error: authError } = await supabase.auth.updateUser({ password });
    if (authError) {
      setError(authError.message);
    } else {
      await supabase.auth.signOut();
      setSession(null);
      setPassword("");
      setConfirmPassword("");
      setMode("login");
      setMessage("Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter.");
    }
    setBusy(false);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setMode("login");
    clearFeedback();
  };

  if (loading) return <div className="auth-loading">Vérification de votre session…</div>;
  if (mode === "update" && supabase) {
    return <main className="auth-screen"><section className="auth-card">
      <div className="auth-brand">PF<span>M</span></div>
      <div className="eyebrow">RÉCUPÉRATION DU COMPTE</div>
      <h1>Nouveau mot de passe</h1>
      <p className="auth-intro">Choisissez un nouveau mot de passe pour votre compte.</p>
      <form onSubmit={handleUpdatePassword} className="auth-form">
        <label>Nouveau mot de passe<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3.25rem" }} type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" minLength={8} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} style={{ position: "absolute", right: "0.75rem", border: 0, background: "transparent", cursor: "pointer", padding: "0.25rem" }}>{showPassword ? "🙈" : "👁️"}</button></div></label>
        <label>Confirmer le nouveau mot de passe<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3.25rem" }} type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} required /><button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Masquer la confirmation" : "Afficher la confirmation"} title={showConfirmPassword ? "Masquer la confirmation" : "Afficher la confirmation"} style={{ position: "absolute", right: "0.75rem", border: 0, background: "transparent", cursor: "pointer", padding: "0.25rem" }}>{showConfirmPassword ? "🙈" : "👁️"}</button></div></label>
        <button className="auth-submit" disabled={busy}>{busy ? "Modification…" : "Enregistrer le nouveau mot de passe"}</button>
      </form>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {message && <div className="auth-message" role="status">{message}</div>}
    </section></main>;
  }

  if (session) return <><div className="session-strip"><span>Connecté : <strong>{session.user.email}</strong></span><button onClick={signOut}>Se déconnecter</button></div>{children}</>;
  if (!isSupabaseConfigured || !supabase) return <main className="auth-screen"><section className="auth-card"><div className="auth-brand">PF<span>M</span></div><div className="eyebrow">CONFIGURATION REQUISE</div><h1>Connexion à POINT FOCAL MATRIX</h1><p>Ajoutez les variables VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans les paramètres de déploiement du frontend. N'utilisez jamais une clé service_role dans le navigateur.</p></section></main>;

  return <main className="auth-screen"><section className="auth-card">
    <div className="auth-brand">PF<span>M</span></div><div className="eyebrow">ESPACE MEMBRE · BNB SMART CHAIN</div>
    <h1>{(mode === "confirm" || mode === "resend") ? "Confirmez votre adresse e-mail" : mode === "forgot" ? "Mot de passe oublié ?" : "Bienvenue dans votre espace"}</h1>
    <p className="auth-intro">{mode === "confirm" ? "Ouvrez le lien de confirmation pour activer votre compte. Si le lien manque ou a expiré, demandez-en un nouveau." : mode === "resend" ? "Saisissez l’adresse e-mail utilisée lors de l’inscription." : mode === "forgot" ? "Saisissez votre adresse e-mail pour recevoir un lien de récupération." : "Inscrivez-vous ou connectez-vous avec votre adresse e-mail et votre mot de passe."}</p>

    {(mode === "signup" || mode === "login") && <div className="auth-tabs">
      <button type="button" className={mode === "signup" ? "selected" : ""} onClick={() => {setMode("signup");clearFeedback();}}>Inscription</button>
      <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => {setMode("login");clearFeedback();}}>Connexion</button>
    </div>}

    {mode === "signup" && <form onSubmit={handleSignup} className="auth-form" noValidate={false}>
      <label>Nom d'affichage<input value={name} onChange={e=>setName(e.target.value)} placeholder="Votre nom" maxLength={80} autoComplete="name" required /></label>
      <label>Code du parrain <span className="optional">(facultatif pour la racine)</span><input value={sponsor} onChange={e=>setSponsor(e.target.value.toUpperCase())} placeholder="8 caractères" maxLength={8} /></label>
      <label>Adresse USDT (BNB Smart Chain · BEP-20)
        <input
          value={walletAddress}
          onChange={(e) => setWalletAddress(normalizeWalletAddress(e.target.value).slice(0, 42))}
          onPaste={(e) => {
            e.preventDefault();
            const pasted = e.clipboardData.getData("text");
            setWalletAddress(normalizeWalletAddress(pasted).slice(0, 42));
          }}
          placeholder="0x…"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={42}
          maxLength={42}
          pattern="0x[0-9a-fA-F]{40}"
          title="Saisissez une adresse BEP-20 de 42 caractères : 0x suivi de 40 caractères hexadécimaux (0-9, a-f)."
          required
        />
      </label>
      <p className="auth-intro">Adresse obligatoire : 42 caractères au total, commençant par 0x. Les lettres O/o sont automatiquement converties en chiffre 0.</p>
      <label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" required /></label>
      <label>Mot de passe<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3.25rem" }} type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" minLength={8} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} style={{ position: "absolute", right: "0.75rem", border: 0, background: "transparent", cursor: "pointer", padding: "0.25rem" }}>{showPassword ? "🙈" : "👁️"}</button></div></label>
      <label>Confirmer le mot de passe<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3.25rem" }} type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} required /><button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Masquer la confirmation" : "Afficher la confirmation"} title={showConfirmPassword ? "Masquer la confirmation" : "Afficher la confirmation"} style={{ position: "absolute", right: "0.75rem", border: 0, background: "transparent", cursor: "pointer", padding: "0.25rem" }}>{showConfirmPassword ? "🙈" : "👁️"}</button></div></label>
      <button className="auth-submit" disabled={busy}>{busy ? "Inscription…" : "Créer mon compte"}</button>
    </form>}

    {mode === "login" && <form onSubmit={handleLogin} className="auth-form">
      <label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" required /></label>
      <label>Mot de passe<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3.25rem" }} type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} style={{ position: "absolute", right: "0.75rem", border: 0, background: "transparent", cursor: "pointer", padding: "0.25rem" }}>{showPassword ? "🙈" : "👁️"}</button></div></label>
      <button className="auth-submit" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      <button type="button" className="auth-back" onClick={()=>{setMode("forgot");clearFeedback();}}>Mot de passe oublié ?</button>
      <button type="button" className="auth-back" disabled={busy} onClick={() => { setMode("resend"); setPassword(""); setShowPassword(false); clearFeedback(); }}>Renvoyer le lien de confirmation</button>
    </form>}

    {mode === "forgot" && <form onSubmit={handleForgotPassword} className="auth-form">
      <label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" required /></label>
      <button className="auth-submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer le lien de récupération"}</button>
      <button type="button" className="auth-back" onClick={()=>{setMode("login");clearFeedback();}}>Retour à la connexion</button>
    </form>}

    {(mode === "confirm" || mode === "resend") && <form onSubmit={handleResendConfirmation} className="auth-form">
      <label>Adresse e-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" disabled={busy} required /></label>
      <button className="auth-submit" disabled={busy}>{busy ? "Envoi…" : "Renvoyer le lien de confirmation"}</button>
      <button type="button" className="auth-back" disabled={busy} onClick={() => { setMode("login"); clearFeedback(); }}>Retour à la connexion</button>
    </form>}

    {error && <div className="auth-error" role="alert">{error}</div>}
    {message && <div className="auth-message" role="status">{message}</div>}
    <div className="auth-footnote">Compte protégé par mot de passe et confirmation de l’adresse e-mail.</div>
  </section></main>;
}