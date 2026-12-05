import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

type AccessData = {
  status: "matrix_only" | "pending" | "verified" | "suspended" | string;
  pointFocalAccountLinked: boolean;
  pointFocalCommunityLinkEnabled: boolean;
  pointFocalCommunityLink?: string | null;
  matrixKmLinkEnabled: boolean;
  matrixKmLink?: string | null;
  ordinaryMatrixLinkEnabled: boolean;
  ordinaryMatrixLinkBlocked?: boolean;
};

const APP_API = "https://point-focal.onrender.com/api";
const MATRIX_API = import.meta.env.VITE_MATRIX_API_URL as string | undefined;
const TURNSTILE_SITE_KEY = import.meta.env.VITE_POINT_FOCAL_TURNSTILE_SITE_KEY as string | undefined;

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        action?: string;
        callback: (token: string) => void;
        "expired-callback"?: () => void;
        "error-callback"?: () => void;
      }) => string | number;
      reset: (widgetId?: string | number) => void;
      remove: (widgetId: string | number) => void;
    };
  }
}

export default function PlatformLinkPanel() {
  const [access, setAccess] = useState<AccessData | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReady, setTurnstileReady] = useState(false);
  const turnstileContainer = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | number | null>(null);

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

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    const scriptId = "point-focal-turnstile-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    let createdScript = false;

    const renderWidget = () => {
      if (!window.turnstile || !turnstileContainer.current || turnstileWidgetId.current !== null) return;
      turnstileWidgetId.current = window.turnstile.render(turnstileContainer.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: "auth",
        callback: (token) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": () => setTurnstileToken("")
      });
      setTurnstileReady(true);
    };

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      createdScript = true;
    }
    script.addEventListener("load", renderWidget);
    if (createdScript) document.head.appendChild(script);
    if (window.turnstile) renderWidget();

    return () => {
      script?.removeEventListener("load", renderWidget);
      if (turnstileWidgetId.current !== null && window.turnstile) {
        window.turnstile.remove(turnstileWidgetId.current);
        turnstileWidgetId.current = null;
      }
    };
  }, []);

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
      if (!TURNSTILE_SITE_KEY || !turnstileToken) throw new Error("Terminez d’abord la vérification anti-robot Cloudflare.");

      // Authenticate directly with POINT FOCAL APP. The APP token is kept
      // in memory for this request only and is never written to localStorage.
      const appLoginResponse = await fetch(`${APP_API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password, turnstileToken })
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
      if (turnstileWidgetId.current !== null) window.turnstile?.reset(turnstileWidgetId.current);
      setTurnstileToken("");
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
        <div><span>Communauté POINT FOCAL APP</span><strong>{loading ? "Vérification…" : access?.pointFocalCommunityLinkEnabled ? "Accès autorisé" : access?.status === "pending" ? "Vérification en attente" : access ? "Non associé" : "Non vérifié"}</strong></div>
        <div><span>POINT FOCAL MATRIX KM</span><strong>{loading ? "Vérification…" : access?.matrixKmLinkEnabled ? "Accès autorisé" : access ? "En attente" : "Non vérifié"}</strong></div>
        <div><span>Lien MATRIX ordinaire</span><strong>{loading ? "Vérification…" : access?.ordinaryMatrixLinkEnabled ? "Autorisé" : access ? "Bloqué" : "Non vérifié"}</strong></div>
      </div>
      {access?.pointFocalCommunityLink && (
        <div className="platform-personal-link">
          <span>Votre lien personnel POINT FOCAL APP</span>
          <a href={access.pointFocalCommunityLink} target="_blank" rel="noopener noreferrer">{access.pointFocalCommunityLink}</a>
        </div>
      )}
      {access?.matrixKmLink && (
        <div className="platform-personal-link">
          <span>Votre lien personnel POINT FOCAL MATRIX KM</span>
          <a href={access.matrixKmLink} target="_blank" rel="noopener noreferrer">{access.matrixKmLink}</a>
          <small>Ce lien transmet automatiquement votre code de parrainage MATRIX.</small>
        </div>
      )}
      {access?.status === "pending" && (
        <div className="auth-message" role="status">Votre demande d’association est enregistrée, mais le parrainage commun n’est pas encore confirmé. Si votre parrain n’a pas encore associé ses deux comptes, la validation pourra être relancée après son association. Vous pouvez aussi vous reconnecter avec le bon compte APP si nécessaire.</div>
      )}
      {access?.status === "verified" && !access.pointFocalCommunityLink && (
        <div className="auth-message" role="status">Votre association est vérifiée. Le lien personnel APP apparaîtra lorsque POINT FOCAL APP aura activé votre lien d’invitation.</div>
      )}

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
          {TURNSTILE_SITE_KEY ? <div className="platform-turnstile" ref={turnstileContainer} /> : <p className="auth-error">La clé publique Turnstile doit être configurée avant la liaison.</p>}
          <button className="auth-submit" disabled={busy || loading || !turnstileReady || !turnstileToken}>{busy ? "Vérification des comptes…" : "Vérifier et associer mes comptes"}</button>
        </form>
      )}

      {error && <div className="auth-error" role="alert">{error}</div>}
      {message && <div className="auth-message" role="status">{message}</div>}
      <button className="auth-secondary" type="button" onClick={() => { setLoading(true); void loadAccess(); }} disabled={loading}>Actualiser le statut</button>
      <p className="auth-footnote">Aucun parrain, placement, identifiant racine ou arbre de généalogie n’est modifié par cette opération.</p>
    </section>
  );
}
