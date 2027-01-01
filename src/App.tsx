import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

type MemberProfile = { display_name: string; member_code: string; account_status: string; wallet_address: string | null; wallet_network: string | null };

type DashboardPosition = {
  position_id: string;
  member_code: string;
  display_name: string;
  line: "L1" | "L2";
  status: string;
  gains_l1: number;
  gains_l2: number;
  total_gains: number;
  permanent_role: string | null;
  entry_mode: string;
  created_at: string;
  queued_l1_at: string | null;
  entered_l1_at: string | null;
  queued_l2_at: string | null;
  entered_l2_at: string | null;
  closed_at: string | null;
};

type DonRecipient = {
  status: string;
  message: string;
  amount_bnb?: number;
  position_id?: string | null;
  fallback_root?: boolean;
  beneficiary_id?: string;
  wallet_address?: string;
};

type Pack14Target = {
  status: string;
  message: string;
  position_id?: string;
  beneficiary_id?: string;
  wallet_address?: string;
  pack_amount_bnb?: number;
  parts?: number;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  try { return new Date(value).toLocaleString("fr-FR"); } catch { return value; }
}

function statusLabel(status: string) {
  switch (status) {
    case "unpaid": return "Non payée";
    case "waiting_l1": return "En file d’attente L1 (FIFO)";
    case "in_l1": return "Active en L1";
    case "waiting_l2": return "En file d’attente L2 (FIFO)";
    case "in_l2": return "Active en L2";
    case "closed": return "Clôturée";
    case "cancelled": return "Annulée";
    default: return status;
  }
}

function entryLabel(mode: string) {
  switch (mode) {
    case "SELF": return "Personnel (SELF)";
    case "KM": return "Koma Mopao (KM)";
    case "SURPLUS_GAZ": return "Surplus de gaz";
    case "PACK": return "Pack";
    case "REPOSITIONNEMENT": return "Repositionnement";
    default: return mode;
  }
}

function useClipboardCopy() {
  const [copied, setCopied] = useState(false);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }
  return { copied, copy };
}

function PaymentPanel() {
  const [tab, setTab] = useState<"don" | "pack14">("don");
  const [donRecipient, setDonRecipient] = useState<DonRecipient | null>(null);
  const [packTarget, setPackTarget] = useState<Pack14Target | null>(null);
  const [status, setStatus] = useState("Chargement…");
  const [attempt, setAttempt] = useState(0);
  const { copied, copy } = useClipboardCopy();

  useEffect(() => {
    let alive = true;
    const client = supabase;
    setStatus("Chargement…");
    setDonRecipient(null);
    setPackTarget(null);
    async function load() {
      if (!client) { if (alive) setStatus("Connexion non configurée."); return; }
      try {
        const [donRes, packRes] = await Promise.all([
          client.rpc("fn_trouver_destinataire_don"),
          client.rpc("fn_trouver_cible_pack14"),
        ]);
        if (!alive) return;
        if (donRes.error || !donRes.data) { setStatus("Impossible de déterminer le destinataire du don."); return; }
        setDonRecipient(donRes.data as DonRecipient);
        if (packRes.data) setPackTarget(packRes.data as Pack14Target);
        setStatus("");
      } catch { if (alive) setStatus("Connexion indisponible."); }
    }
    void load();
    return () => { alive = false; };
  }, [attempt]);

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Effectuer un paiement</h2>
          <p>Paiement P2P en BNB sur BNB Smart Chain (BEP-20).</p>
        </div>
        <span className="live-tag">TEMPS RÉEL</span>
      </div>

      <div className="auth-tabs" style={{ marginBottom: "1rem" }}>
        <button type="button" className={tab === "don" ? "selected" : ""} onClick={() => setTab("don")}>
          Don L1 · 0,004 BNB
        </button>
        <button type="button" className={tab === "pack14" ? "selected" : ""} onClick={() => setTab("pack14")}>
          Pack 14 · 0,040 BNB
        </button>
      </div>

      {status && <p role="status">{status}</p>}

      {tab === "don" && donRecipient && (
        <section className="panel">
          <h2>Don vers la file L1</h2>

          {donRecipient.status === "ok" && donRecipient.wallet_address && (
            <>
              {donRecipient.fallback_root && (
                <div className="notice">
                  <span>i</span>
                  <p>File L1 vide pour l’instant : le don est routé vers la <strong>Racine</strong>.</p>
                </div>
              )}

              <dl style={{ overflowWrap: "anywhere" }}>
                <dt>Montant du don</dt><dd>{donRecipient.amount_bnb ?? 0.0036} BNB</dd>
                <dt>Contribution gaz</dt><dd>0,0004 BNB</dd>
                <dt>Total à envoyer</dt><dd><strong>0,004 BNB</strong></dd>
                <dt>Réseau</dt><dd>BNB Smart Chain (BEP-20)</dd>
                <dt>Adresse destinataire</dt><dd>{donRecipient.wallet_address}</dd>
                {donRecipient.position_id && <><dt>Position cible (L1)</dt><dd>{donRecipient.position_id}</dd></>}
              </dl>

              <button type="button" className="primary-button" onClick={() => void copy(donRecipient.wallet_address || "")}>
                {copied ? "Adresse copiée ✓" : "Copier l’adresse"}
              </button>

              <div className="notice" style={{ marginTop: "1rem" }}>
                <span>⚠</span>
                <p>Envoyez uniquement sur le réseau <strong>BNB Smart Chain (BEP-20)</strong>. Toute erreur de réseau ou d’adresse peut entraîner une perte définitive.</p>
              </div>
            </>
          )}

          {donRecipient.status !== "ok" && (
            <div className="notice">
              <span>!</span>
              <p><strong>Paiement indisponible :</strong> {donRecipient.message}</p>
            </div>
          )}

          <button type="button" className="text-button" onClick={() => setAttempt(n => n + 1)}>
            Actualiser le destinataire
          </button>
        </section>
      )}

      {tab === "pack14" && packTarget && (
        <section className="panel">
          <h2>Pack 14 — Position L2 à 0 gain</h2>

          {packTarget.status === "ok" && packTarget.wallet_address && (
            <>
              <dl style={{ overflowWrap: "anywhere" }}>
                <dt>Montant du pack</dt><dd><strong>{packTarget.pack_amount_bnb ?? 0.04} BNB</strong></dd>
                <dt>Parts</dt><dd>{packTarget.parts ?? 14} gains L2</dd>
                <dt>Réseau</dt><dd>BNB Smart Chain (BEP-20)</dd>
                <dt>Adresse destinataire</dt><dd>{packTarget.wallet_address}</dd>
                {packTarget.position_id && <><dt>Position L2 cible</dt><dd>{packTarget.position_id}</dd></>}
              </dl>

              <button type="button" className="primary-button" onClick={() => void copy(packTarget.wallet_address || "")}>
                {copied ? "Adresse copiée ✓" : "Copier l’adresse"}
              </button>

              <div className="notice" style={{ marginTop: "1rem" }}>
                <span>⚠</span>
                <p>Le Pack 14 est <strong>facultatif</strong> et distinct du repositionnement automatique. Il alimente uniquement une position déjà en L2 et encore à 0 gain.</p>
              </div>
            </>
          )}

          {packTarget.status !== "ok" && (
            <div className="notice">
              <span>!</span>
              <p><strong>Pack 14 indisponible :</strong> {packTarget.message}</p>
            </div>
          )}

          <button type="button" className="text-button" onClick={() => setAttempt(n => n + 1)}>
            Actualiser la cible
          </button>
        </section>
      )}
    </>
  );
}

function MemberPositionsPanel() {
  const [positions, setPositions] = useState<DashboardPosition[]>([]);
  const [status, setStatus] = useState("Chargement des positions…");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const client = supabase;
    setStatus("Chargement des positions…");
    async function load() {
      if (!client) { if (alive) setStatus("Connexion non configurée."); return; }
      try {
        const { data: auth, error: authError } = await client.auth.getUser();
        if (authError || !auth.user) { if (alive) setStatus("Session non vérifiée."); return; }
        const { data, error } = await client
          .from("v_member_positions_dashboard")
          .select("position_id,member_code,display_name,line,status,gains_l1,gains_l2,total_gains,permanent_role,entry_mode,created_at,queued_l1_at,entered_l1_at,queued_l2_at,entered_l2_at,closed_at")
          .order("created_at", { ascending: true });
        if (!alive) return;
        if (error) { setStatus("Impossible de charger les positions."); return; }
        setPositions((data as DashboardPosition[]) || []);
        setStatus("");
      } catch { if (alive) setStatus("Connexion indisponible."); }
    }
    void load();
    return () => { alive = false; };
  }, [attempt]);

  const activeCount = positions.filter(p => ["waiting_l1", "in_l1", "waiting_l2", "in_l2"].includes(p.status)).length;
  const closedCount = positions.filter(p => p.status === "closed").length;
  const totalGains = positions.reduce((sum, p) => sum + Number(p.total_gains || 0), 0);
  const role = positions[0]?.permanent_role || null;

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Comptes et positions</h2>
          <p>Données officielles chargées depuis le backend.</p>
        </div>
        <span className="live-tag">TEMPS RÉEL</span>
      </div>

      <section className="stats-grid">
        <InfoCard label="POSITIONS" value={String(positions.length)} detail="Total de vos positions" icon="▤" />
        <InfoCard label="ACTIVES / EN FILE" value={String(activeCount)} detail="L1 et L2" icon="↗" />
        <InfoCard label="CLÔTURÉES" value={String(closedCount)} detail="Parcours terminés" icon="✓" />
        <InfoCard label="GAINS TOTAUX" value={`${totalGains} G`} detail="Unités de gain (0,0036 BNB)" icon="◈" />
      </section>

      {role && (
        <div className="notice">
          <span>★</span>
          <p><strong>Statut permanent :</strong> {role === "root" ? "Racine" : "Leader du prélancement"}.</p>
        </div>
      )}

      <section className="panel">
        <h2>Mes positions</h2>
        {status && <p role="status">{status}</p>}
        {!status && positions.length === 0 && <p>Aucune position pour le moment.</p>}
        {positions.map((p) => (
          <div key={p.position_id} style={{ borderTop: "1px solid rgba(255,255,255,0.08)", padding: "0.75rem 0" }}>
            <dl style={{ overflowWrap: "anywhere" }}>
              <dt>Position</dt><dd>{p.position_id}</dd>
              <dt>Ligne</dt><dd>{p.line}</dd>
              <dt>Statut</dt><dd>{statusLabel(p.status)}</dd>
              <dt>Mode d’entrée</dt><dd>{entryLabel(p.entry_mode)}</dd>
              <dt>Gains L1</dt><dd>{p.gains_l1} / 2</dd>
              <dt>Gains L2</dt><dd>{p.gains_l2} / 15</dd>
              <dt>Total gains</dt><dd>{p.total_gains}</dd>
              <dt>Mise en file L1</dt><dd>{formatDate(p.queued_l1_at)}</dd>
              {p.closed_at && <><dt>Clôturée le</dt><dd>{formatDate(p.closed_at)}</dd></>}
            </dl>
          </div>
        ))}
        <button type="button" className="text-button" onClick={() => setAttempt(n => n + 1)}>
          Actualiser les positions
        </button>
      </section>
    </>
  );
}

function MemberProfilePanel({ editable = false }: { editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [wallet, setWallet] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function saveProfile() {
    const client = supabase;
    const value = name.trim();
    const walletValue = wallet.trim();

    if (!client || busy || !value || value.length > 80) return;

    if (!/^0x[a-fA-F0-9]{40}$/.test(walletValue)) {
      setFeedback("Adresse BEP-20 invalide : 42 caractères, commençant par 0x, chiffres et lettres A-F uniquement (pas de lettre O).");
      return;
    }

    setBusy(true); setFeedback("");
    try {
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError || !auth.user) throw new Error("Session");
      const { data, error } = await client
        .from("member_profiles")
        .update({
          display_name: value,
          wallet_address: walletValue,
          wallet_network: "BEP-20"
        })
        .eq("id", auth.user.id)
        .select("display_name, wallet_address")
        .single();
      if (error || !data) throw new Error("Update");
      setEditing(false);
      setFeedback("Profil enregistré.");
      setAttempt(n => n + 1);
    } catch {
      setFeedback("Modification impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [status, setStatus] = useState("Chargement du profil…");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const client = supabase;
    setProfile(null);
    setStatus("Chargement du profil…");
    async function load() {
      if (!client) { if (alive) setStatus("Connexion non configurée."); return; }
      try {
        const { data: auth, error: authError } = await client.auth.getUser();
        if (authError || !auth.user) { if (alive) setStatus("Session non vérifiée."); return; }
        const { data, error } = await client.from("member_profiles").select("display_name,member_code,account_status,wallet_address,wallet_network").eq("id", auth.user.id).maybeSingle();
        if (!alive) return;
        if (error) { setStatus("Impossible de charger le profil."); return; }
        if (!data) { setStatus("Profil introuvable."); return; }
        setProfile(data as MemberProfile); setStatus("");
      } catch { if (alive) setStatus("Connexion indisponible."); }
    }
    void load();
    return () => { alive = false; };
  }, [attempt]);

  return (
    <section className="panel">
      <h2>Mon profil</h2>
      {profile ? (
        <dl style={{ overflowWrap: "anywhere" }}>
          <dt>Nom</dt><dd>{profile.display_name}</dd>
          <dt>Code membre</dt><dd>{profile.member_code}</dd>
          <dt>Statut administratif</dt><dd>{profile.account_status}</dd>
          <dt>Portefeuille enregistré</dt><dd>{profile.wallet_address || "Non renseigné"}</dd>
          <dt>Réseau enregistré</dt><dd>{profile.wallet_network || "Non renseigné"}</dd>
        </dl>
      ) : (
        <p role="status">{status}</p>
      )}
      <button type="button" className="text-button" onClick={() => setAttempt(n => n + 1)}>
        Actualiser le profil
      </button>
      {editable && profile && (
        editing ? (
          <form onSubmit={e => { e.preventDefault(); void saveProfile(); }}>
            <label>
              Nom d’affichage
              <input value={name} onChange={e => setName(e.target.value)} required maxLength={80} disabled={busy} />
            </label>
            <label>
              Adresse portefeuille (BEP-20)
              <input
                value={wallet}
                onChange={e => setWallet(e.target.value.trim())}
                placeholder="0x…"
                required
                minLength={42}
                maxLength={42}
                pattern="0x[0-9a-fA-F]{40}"
                title="42 caractères : 0x suivi de 40 caractères hexadécimaux (0-9, A-F)."
                disabled={busy}
              />
            </label>
            <button type="submit" disabled={busy || !name.trim()}>Enregistrer</button>
            <button type="button" disabled={busy} onClick={() => { setEditing(false); setFeedback(""); }}>Annuler</button>
          </form>
        ) : (
          <button type="button" className="text-button" onClick={() => {
            setName(profile.display_name);
            setWallet(profile.wallet_address || "");
            setEditing(true);
            setFeedback("");
          }}>Modifier mon profil</button>
        )
      )}
      {feedback && <p role="status">{feedback}</p>}
      <p>Le statut administratif ne confirme pas un paiement. Le nom et l’adresse BEP-20 sont modifiables ici.</p>
    </section>
  );
}

function AccountSecurityPanel() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function request(kind: "email" | "password") {
    const client = supabase;
    if (!client || busy) return;
    setBusy(true); setMessage("");
    try {
      const { data, error } = await client.auth.getUser();
      if (error || !data.user?.email) throw new Error("Session");
      if (kind === "password") {
        const result = await client.auth.resetPasswordForEmail(data.user.email, { redirectTo: window.location.origin + "/?auth=recovery" });
        if (result.error) throw result.error;
        setMessage("Un lien de réinitialisation a été demandé pour votre adresse actuelle.");
      } else {
        const next = email.trim().toLowerCase();
        if (!next || next === data.user.email.toLowerCase()) { setMessage("Saisissez une nouvelle adresse différente."); return; }
        const result = await client.auth.updateUser({ email: next }, { emailRedirectTo: window.location.origin });
        if (result.error) throw result.error;
        setMessage("Demande enregistrée. Suivez les instructions de confirmation envoyées par e-mail.");
        setEmail("");
      }
    } catch { setMessage("Demande impossible. Vérifiez votre connexion ou reconnectez-vous."); } finally { setBusy(false); }
  }
  return <section className="panel"><h2>Sécurité du compte</h2><h3>Mot de passe</h3><p>Demandez un lien de réinitialisation à votre adresse actuelle.</p><button type="button" disabled={busy} onClick={() => void request("password")}>Envoyer le lien</button><h3>Adresse e-mail</h3><form onSubmit={e => {e.preventDefault(); void request("email");}}><label>Nouvelle adresse<input type="email" autoComplete="email" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /></label><button type="submit" disabled={busy}>Demander la modification</button></form><p role="status">{message}</p></section>;
}

type SectionId =
  | "overview"
  | "pay"
  | "line1"
  | "line2"
  | "level"
  | "bonus"
  | "withdraw"
  | "transactions"
  | "referrals"
  | "guide"
  | "settings"
  | "point-focal";

const navigation: { id: SectionId; label: string; icon: string }[] = [
  { id: "overview", label: "Vue générale", icon: "⌂" },
  { id: "pay", label: "Effectuer un paiement", icon: "↗" },
  { id: "line1", label: "Ligne 1", icon: "Ⅰ" },
  { id: "line2", label: "Ligne 2", icon: "Ⅱ" },
  { id: "level", label: "Comptes et positions", icon: "▤" },
  { id: "bonus", label: "Bonus de parrainage", icon: "✳" },
  { id: "withdraw", label: "Retrait", icon: "⇧" },
  { id: "transactions", label: "Transactions", icon: "↔" },
  { id: "referrals", label: "Filleuls directs", icon: "♧" },
  { id: "guide", label: "Guide POINT FOCAL MATRIX", icon: "?" },
  { id: "settings", label: "Paramètres", icon: "⚙" },
  { id: "point-focal", label: "Plateforme POINT FOCAL", icon: "◎" },
];

const titles: Record<SectionId, string> = {
  overview: "Vue générale",
  pay: "Effectuer un paiement",
  line1: "Ligne 1",
  line2: "Ligne 2",
  level: "Comptes et positions",
  bonus: "Bonus de parrainage",
  withdraw: "Retrait",
  transactions: "Transactions",
  referrals: "Filleuls directs",
  guide: "Guide POINT FOCAL MATRIX",
  settings: "Paramètres",
  "point-focal": "La plateforme POINT FOCAL",
};

const platformUrl = "https://pointfocalapp.com";

const languages = [
  ["fr", "Français"], ["en", "English"], ["es", "Español"], ["pt", "Português"],
  ["ar", "العربية"], ["hi", "हिन्दी"], ["zh", "中文"], ["bn", "বাংলা"],
  ["ru", "Русский"], ["ja", "日本語"], ["pa", "ਪੰਜਾਬੀ"], ["de", "Deutsch"],
  ["jv", "Basa Jawa"], ["ko", "한국어"], ["te", "తెలుగు"], ["mr", "मराठी"],
  ["tr", "Türkçe"], ["ta", "தமிழ்"], ["ur", "اردو"], ["vi", "Tiếng Việt"],
  ["ht", "Kreyòl ayisyen"],
] as const;

const platformLabels: Record<string, { button: string; subtitle: string }> = {
  fr: { button: "Rejoindre gratuitement POINT FOCAL – le réseau mondial", subtitle: "Accéder à la plateforme officielle" },
  en: { button: "Join POINT FOCAL – the global network for free", subtitle: "Access the official platform" },
  es: { button: "Unirse gratis a POINT FOCAL – la red mundial", subtitle: "Acceder a la plataforma oficial" },
  pt: { button: "Junte-se gratuitamente à POINT FOCAL – a rede mundial", subtitle: "Aceder à plataforma oficial" },
  ar: { button: "انضم مجانًا إلى POINT FOCAL – الشبكة العالمية", subtitle: "الدخول إلى المنصة الرسمية" },
  hi: { button: "POINT FOCAL – वैश्विक नेटवर्क से निःशुल्क जुड़ें", subtitle: "आधिकारिक प्लेटफ़ॉर्म पर जाएँ" },
  zh: { button: "免费加入 POINT FOCAL – 全球网络", subtitle: "访问官方平台" },
  bn: { button: "বিনামূল্যে POINT FOCAL – বিশ্ব নেটওয়ার্কে যোগ দিন", subtitle: "অফিশিয়াল প্ল্যাটফর্মে প্রবেশ করুন" },
  ru: { button: "Бесплатно присоединиться к POINT FOCAL – мировой сети", subtitle: "Перейти на официальную платформу" },
  ja: { button: "POINT FOCAL – 世界ネットワークに無料で参加", subtitle: "公式プラットフォームへ" },
  pa: { button: "POINT FOCAL – ਗਲੋਬਲ ਨੈੱਟਵਰਕ ਨਾਲ ਮੁਫ਼ਤ ਜੁੜੋ", subtitle: "ਅਧਿਕਾਰਤ ਪਲੇਟਫਾਰਮ ਖੋਲ੍ਹੋ" },
  de: { button: "Kostenlos POINT FOCAL – dem globalen Netzwerk beitreten", subtitle: "Offizielle Plattform öffnen" },
  jv: { button: "Gabung gratis POINT FOCAL – jaringan global", subtitle: "Bukak platform resmi" },
  ko: { button: "POINT FOCAL – 글로벌 네트워크 무료 가입", subtitle: "공식 플랫폼 이용" },
  te: { button: "POINT FOCAL – ప్రపంచ నెట్‌వర్క్‌లో ఉచితంగా చేరండి", subtitle: "అధికారిక వేదికను తెరవండి" },
  mr: { button: "POINT FOCAL – जागतिक नेटवर्कमध्ये विनामूल्य सामील व्हा", subtitle: "अधिकृत प्लॅटफॉर्म उघडा" },
  tr: { button: "POINT FOCAL – küresel ağa ücretsiz katılın", subtitle: "Resmî platforma erişin" },
  ta: { button: "POINT FOCAL – உலக வலையமைப்பில் இலவசமாக இணையுங்கள்", subtitle: "அதிகாரப்பூர்வ தளத்தை அணுகவும்" },
  ur: { button: "POINT FOCAL – عالمی نیٹ ورک میں مفت شامل ہوں", subtitle: "سرکاری پلیٹ فارم کھولیں" },
  ht: { button: "Antre gratis nan POINT FOCAL – rezo mondyal la", subtitle: "Ale sou platfòm ofisyèl la" },
  vi: { button: "Tham gia miễn phí POINT FOCAL – mạng lưới toàn cầu", subtitle: "Truy cập nền tảng chính thức" },
};

function App() {
  const [active, setActive] = useState<SectionId>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem("pfm-language");
    if (saved && languages.some(([code]) => code === saved)) return saved;
    const browser = navigator.language?.split("-")[0] || "fr";
    return languages.some(([code]) => code === browser) ? browser : "fr";
  });
  const platformText = platformLabels[language] || platformLabels.fr;
  useEffect(() => {
    localStorage.setItem("pfm-language", language);
    document.documentElement.lang = language;
    document.documentElement.dir = ["ar", "ur"].includes(language) ? "rtl" : "ltr";
  }, [language]);

  const selectSection = (id: SectionId) => {
    setActive(id);
    setMenuOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">PF<span>M</span></div>
          <div>
            <strong>POINT FOCAL</strong>
            <small>MATRIX</small>
          </div>
        </div>

        <div className="sidebar-caption">ESPACE MEMBRE</div>
        <nav className="navigation" aria-label="Navigation principale">
          {navigation.map((item) => (
            <button
              className={`nav-item ${active === item.id ? "active" : ""}`}
              key={item.id}
              onClick={() => selectSection(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {active === item.id && <span className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="network-status"><span /> Interface initiale</div>
          <small>POINT FOCAL MATRIX · v0.1</small>
        </div>
      </aside>

      {menuOpen && <button className="scrim" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Ouvrir le menu">☰</button>
          <div className="breadcrumb">Espace membre <span>/</span> {titles[active]}</div>
          <div className="topbar-right">
            <label className="language-control" aria-label="Langue de l’interface">
              <span>文</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Choisir la langue">
                {languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
            <span className="chain-pill"><i /> BNB SMART CHAIN</span>
            <div className="avatar">M</div>
          </div>
        </header>

        <div className="page-content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">VOTRE ESPACE PERSONNEL</div>
              <h1>{titles[active]}</h1>
              <p className="subheading">Bienvenue dans votre espace POINT FOCAL MATRIX.</p>
            </div>
            <div className="secure-label"><span>✓</span> Espace membre</div>
          </div>

          {active === "overview" ? <Overview onNavigate={selectSection} platformText={platformText} /> : <SectionPage section={active} platformText={platformText} language={language} onLanguageChange={setLanguage} />}
          <footer className="footer">
            <span>© {new Date().getFullYear()} POINT FOCAL MATRIX</span>
            <span>Une plateforme · Un parcours · Des opportunités</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function Overview({ onNavigate, platformText }: { onNavigate: (id: SectionId) => void; platformText: { button: string; subtitle: string } }) {
  return (
    <>
      <section className="hero-card">
        <div className="hero-copy">
          <div className="hero-kicker">VOTRE PARCOURS COMMENCE ICI</div>
          <h2>Construisez votre progression,<br /><em>étape après étape.</em></h2>
          <p>Retrouvez vos informations, vos paiements et votre évolution dans un seul espace.</p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => onNavigate("level")}>Voir mon parcours <span>→</span></button>
            <a className="community-button" href={platformUrl} target="_blank" rel="noopener noreferrer">
              <strong>{platformText.button}</strong><small>{platformText.subtitle}</small>
            </a>
          </div>
        </div>
        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core">PF</div>
          <span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" />
        </div>
      </section>

      <MemberProfilePanel />
      <div className="section-heading"><div><h2>Mon tableau de bord</h2><p>Les données réelles apparaîtront après connexion au backend.</p></div><span className="live-tag">APERÇU</span></div>

      <section className="stats-grid">
        <InfoCard label="STATUT DU COMPTE" value="—" detail="En attente des données du compte" icon="▤" />
        <InfoCard label="SOLDE DISPONIBLE" value="— BNB" detail="Solde à récupérer depuis le backend" icon="◈" />
        <InfoCard label="BONUS DE PARRAINAGE" value="— BNB" detail="Calculé par le système" icon="✳" />
        <InfoCard label="FILLEULS PERSONNELS" value="—" detail="Nombre confirmé par le serveur" icon="♧" />
      </section>

      <section className="lower-grid">
        <div className="panel progress-panel">
          <div className="panel-title"><div><h3>Mon parcours</h3><p>Progression personnelle</p></div><span className="panel-symbol">↗</span></div>
          <div className="empty-state">
            <div className="empty-icon">▥</div>
            <strong>Votre progression sera affichée ici</strong>
            <p>Les comptes, positions et statuts seront chargés depuis les données officielles de votre compte.</p>
            <button className="text-button" onClick={() => onNavigate("level")}>Consulter mes positions <span>→</span></button>
          </div>
        </div>
        <div className="panel quick-panel">
          <div className="panel-title"><div><h3>Accès rapides</h3><p>Les actions principales</p></div></div>
          <button className="quick-link" onClick={() => onNavigate("pay")}><span className="quick-icon">↗</span><span><b>Effectuer un paiement</b><small>Consulter les étapes de paiement</small></span><i>→</i></button>
          <button className="quick-link" onClick={() => onNavigate("transactions")}><span className="quick-icon">↔</span><span><b>Mes transactions</b><small>Consulter l'historique</small></span><i>→</i></button>
          <button className="quick-link" onClick={() => onNavigate("referrals")}><span className="quick-icon">♧</span><span><b>Mon réseau</b><small>Filleuls directs</small></span><i>→</i></button>
        </div>
      </section>
      <div className="notice"><span>i</span><p><strong>Information :</strong> cette première interface est une base de travail. Aucun paiement, retrait ou bonus n'est simulé ni confirmé à ce stade.</p></div>
    </>
  );
}

function InfoCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: string }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><strong className="stat-value">{value}</strong><small>{detail}</small></article>;
}

function SectionPage({ section, platformText, language, onLanguageChange }: { section: SectionId; platformText: { button: string; subtitle: string }; language: string; onLanguageChange: (value: string) => void }) {
  const descriptions: Record<SectionId, string> = {
    overview: "",
    pay: "Les instructions de paiement en BNB sur BNB Smart Chain seront affichées ici après raccordement au backend et au contrat.",
    line1: "Les données de cette ligne ne sont pas encore disponibles.",
    line2: "Les données de cette ligne ne sont pas encore disponibles.",
    level: "Consultez les comptes et positions associés à votre profil.",
    bonus: "Retrouvez les bonus de parrainage confirmés et leur historique.",
    withdraw: "Les informations de retrait, les frais éventuels et le statut des demandes seront affichés ici.",
    transactions: "Consultez l'historique vérifié de vos opérations et leurs confirmations blockchain.",
    referrals: "Retrouvez les membres inscrits directement via votre lien d’invitation.",
    guide: "Le guide présente les précautions de sécurité et les informations de compte.",
    settings: "Gérez vos informations de compte et vos préférences.",
    "point-focal": "Accédez gratuitement à la plateforme officielle POINT FOCAL sur pointfocalapp.com.",
  };
  if (section === "settings") return <><section className="panel"><h2>Préférences de cet appareil</h2><label htmlFor="settings-language">Langue préférée</label><div className="language-control"><select id="settings-language" value={language} onChange={(event) => onLanguageChange(event.target.value)}>{languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></div><p>Cette préférence est enregistrée sur cet appareil. La traduction intégrale de l’interface reste à compléter.</p><button type="button" className="text-button" onClick={() => onLanguageChange("fr")}>Rétablir le français</button></section><MemberProfilePanel editable /><AccountSecurityPanel /></>;
  if (section === "point-focal") return <section className="placeholder-panel"><h2>Plateforme POINT FOCAL</h2><a className="community-button community-button-large" href={platformUrl} target="_blank" rel="noopener noreferrer"><strong>{platformText.button}</strong><small>{platformText.subtitle}</small></a></section>;
  if (section === "level") return <MemberPositionsPanel />;
  if (section === "pay") return <PaymentPanel />;
  if (section === "guide") return <section className="panel"><h2>Guide de sécurité</h2><p>Ne communiquez jamais votre phrase de récupération, votre clé privée ou votre mot de passe. Vérifiez le réseau et le destinataire avant toute transaction. Aucun rendement n’est garanti.</p><p>Les opérations financières ne sont pas disponibles dans cette interface de préparation.</p></section>;
  return (
    <section className="placeholder-panel">
      <div className="placeholder-icon">{navigation.find((item) => item.id === section)?.icon}</div>
      <div className="eyebrow">MODULE EN PRÉPARATION</div>
      <h2>{titles[section]}</h2>
      <p>{descriptions[section]}</p>
      <div className="module-status"><span /> Interface en construction — connexion backend à venir</div>
    </section>
  );
}

export default App;