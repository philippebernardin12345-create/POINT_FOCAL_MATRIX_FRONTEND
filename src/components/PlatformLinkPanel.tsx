import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

type AccessData = {
  status: "matrix_only" | "pending" | "verified" | "suspended" | string;
  pointFocalAccountLinked: boolean;
  pointFocalCommunityLinkEnabled: boolean;
  matrixKmLinkEnabled: boolean;
  ordinaryMatrixLinkEnabled: boolean;
  ordinaryMatrixLinkBlocked?: boolean;
};

const APP_API = "https://point-focal.onrender.com/api";
const MATRIX_API = import.meta.env.VITE_MATRIX_API_URL as string | undefined;

export default function PlatformLinkPanel() {
  const [access, setAccess] = useState<AccessData | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const matrixToken = useCallback(async () => {
    if (!supabase) throw new Error("La session MATRIX n’est pas configurée.");
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !data.session?.access_token) {
      throw new Error("Votre session MATRIX a expiré. Reconnectez-vous.");
    }
    return data.session.access_token;
  }, []);

  const loadAccess = useCallback(async () => {
    if (!MATRIX_API) {
      setLoading(false);
      setError("Le backend MATRIX n’est pas encore configuré sur cet environnement.");
      return;
    }
    try {
      const token = await matrixToken();
      const response = await fetch(`${MATRIX_API.replace(/\/$/, "")}/api/platform-link/access`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = await response.json();
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.error?.message || "Impossible de vérifier vos droits.");
      }
      setAccess(payload.data as AccessData);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de connexion.");
    } finally {
      setLoading(false);
    }
  }, [matrixToken]);

  useEffect(() => { void loadAccess(); }, [loadAccess]);

  const linkAccounts = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!MATRIX_API) throw new Error("Le backend MATRIX n’est pas configuré.");
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) throw new Error("Saisissez votre e-mail et votre mot de passe POINT FOCAL APP.");

      // Authenticate directly with POINT FOCAL APP. The APP token is kept
      // in memory for this request only and is never written to localStorage.
      const appLoginResponse = await fetch(`${APP_API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password })
      });
      const appLogin = await appLoginResponse.json();
      const appToken = appLogin?.data?.token ?? appLogin?.token;
      if (!appLoginResponse.ok || appLogin?.success !== true || typeof appToken !== "string" || !appToken) {
        throw new Error(appLogin?.message || "Connexion POINT FOCAL APP impossible. Vérifiez vos identifiants et la confirmation de votre e-mail.");
      }

      const token = await matrixToken();
      const verifyResponse = await fetch(`${MATRIX_API.replace(/\/$/, "")}/api/platform-link/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ pointFocalAccessToken: appToken })
      });
      const verification = await verifyResponse.json();
      if (!verifyResponse.ok || verification?.success !== true) {
        throw new Error(verification?.error?.message || "La vérification des deux comptes a échoué.");
      }

      setPassword("");
      setMessage("Vos deux comptes ont été vérifiés. Les liens autorisés sont maintenant actualisés.");
      await loadAccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de lier les deux comptes.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="placeholder-panel platform-link-panel">
      <div className="placeholder-icon">⇄</div>
      <div className="eyebrow">IDENTITÉS ET ACCÈS</div>
      <h2>Mes plateformes et mes liens</h2>
      <p>Associez votre compte POINT FOCAL APP à votre compte MATRIX. Le système vérifie le même parrain sur les deux plateformes avant d’activer les liens.</p>

      <div className="platform-link-status">
        <div><span>Communauté POINT FOCAL APP</span><strong>{loading ? "Vérification…" : access?.pointFocalCommunityLinkEnabled ? "Accès autorisé" : access ? "Non associé" : "Non vérifié"}</strong></div>
        <div><span>POINT FOCAL MATRIX KM</span><strong>{loading ? "Vérification…" : access?.matrixKmLinkEnabled ? "Accès autorisé" : access ? "En attente" : "Non vérifié"}</strong></div>
        <div><span>Lien MATRIX ordinaire</span><strong>{loading ? "Vérification…" : access?.ordinaryMatrixLinkEnabled ? "Autorisé" : access ? "Bloqué" : "Non vérifié"}</strong></div>
      </div>

      {access?.status === "verified" ? (
        <div className="auth-message" role="status">Association vérifiée. Les droits d’accès à POINT FOCAL APP et à MATRIX KM sont autorisés. Le lien MATRIX ordinaire est bloqué.</div>
      ) : access?.status === "suspended" ? (
        <div className="auth-error" role="alert">Cette association est suspendue. Une vérification administrative est nécessaire.</div>
      ) : (
        <form className="auth-form platform-link-form" onSubmit={linkAccounts}>
          <h3>Connecter mon compte POINT FOCAL APP</h3>
          <label>Adresse e-mail POINT FOCAL APP
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>Mot de passe POINT FOCAL APP
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <p className="auth-footnote">Vos identifiants sont envoyés au serveur officiel POINT FOCAL APP pour authentification. Le mot de passe n’est pas enregistré par MATRIX dans le navigateur ni dans sa base de données.</p>
          <button className="auth-submit" disabled={busy || loading}>{busy ? "Vérification des comptes…" : "Vérifier et associer mes comptes"}</button>
        </form>
      )}

      {error && <div className="auth-error" role="alert">{error}</div>}
      {message && <div className="auth-message" role="status">{message}</div>}
      <button className="auth-secondary" type="button" onClick={() => { setLoading(true); void loadAccess(); }} disabled={loading}>Actualiser le statut</button>
      <p className="auth-footnote">Aucun parrain, placement, identifiant racine ou arbre de généalogie n’est modifié par cette opération.</p>
    </section>
  );
}
