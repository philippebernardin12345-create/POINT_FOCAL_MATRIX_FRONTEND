import { useState, type FormEvent } from "react";

export type RegistrationDetails = {
  displayName: string;
  invitationCode: string;
  contactEmail: string | null;
};

// The caller must verify invitation and wallet ownership server-side,
// then atomically create the member profile before granting member access.
export default function Web3Registration({ register, captchaReady }: {
  captchaReady: boolean;
  register: (details: RegistrationDetails) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const params = new URLSearchParams(window.location.search);
  const suppliedCode = (params.get("km") ?? params.get("ref") ?? "").trim().toUpperCase();
  const validCode = (value: string) => /^[A-F0-9]{8}$/.test(value) || /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/.test(value);
  const [code, setCode] = useState(validCode(suppliedCode) ? suppliedCode : "");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !captchaReady) return;
    setError("");
    const invitationCode = code.trim().toUpperCase();
    if (!name.trim() || !validCode(invitationCode)) {
      setError("Renseignez votre nom et un code d'invitation Matrix ou KM valide.");
      return;
    }
    setBusy(true);
    try {
      await register({ displayName: name.trim(), invitationCode, contactEmail: email.trim() || null });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Inscription impossible.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="auth-card">
    <div className="auth-brand">PF<span>M</span></div>
    <h1>Créer mon compte Matrix</h1>
    <form className="auth-form" onSubmit={submit}>
      <label>Nom d'affichage<input required maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Code d'invitation<input required minLength={8} maxLength={36} readOnly={validCode(suppliedCode)} value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>
      <label>E-mail (facultatif)<input type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <button className="auth-submit" disabled={busy || !captchaReady}>{busy ? "Inscription en cours…" : "Connecter mon portefeuille et m'inscrire"}</button>
    </form>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {!captchaReady && !busy && <p role="status">Attendez la validation de sécurité avant de continuer.</p>}
    <p className="auth-footnote">La signature de connexion ne déclenche aucun paiement.</p>
  </section>;
}
