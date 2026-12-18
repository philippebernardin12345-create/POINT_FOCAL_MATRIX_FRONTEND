import { useEffect, useState } from "react";
import MatrixPaymentPanel from "./components/MatrixPaymentPanel";
import GasBufferPanel from "./components/GasBufferPanel";
import PlatformLinkPanel from "./components/PlatformLinkPanel";

type SectionId =
  | "overview"
  | "pay"
  | "level"
  | "bonus"
  | "withdraw"
  | "transactions"
  | "referrals"
  | "guide"
  | "settings"
  | "platforms"
  | "point-focal";

const navigation: { id: SectionId; label: string; icon: string }[] = [
  { id: "overview", label: "Vue générale", icon: "⌂" },
  { id: "pay", label: "Effectuer un paiement", icon: "↗" },
  { id: "level", label: "Mon niveau et mes dons", icon: "▤" },
  { id: "bonus", label: "Bonus de parrainage", icon: "✳" },
  { id: "withdraw", label: "Retrait", icon: "⇧" },
  { id: "transactions", label: "Transactions", icon: "↔" },
  { id: "referrals", label: "Filleuls propres et majeurs", icon: "♧" },
  { id: "guide", label: "Guide POINT FOCAL MATRIX", icon: "?" },
  { id: "settings", label: "Paramètres", icon: "⚙" },
  { id: "platforms", label: "Mes plateformes et mes liens", icon: "⇄" },
  { id: "point-focal", label: "Rejoindre POINT FOCAL", icon: "◎" },
];

const titles: Record<SectionId, string> = {
  overview: "Vue générale",
  pay: "Effectuer un paiement",
  level: "Mon niveau et mes dons",
  bonus: "Bonus de parrainage",
  withdraw: "Retrait",
  transactions: "Transactions",
  referrals: "Filleuls propres et majeurs",
  guide: "Guide POINT FOCAL MATRIX",
  settings: "Paramètres",
  platforms: "Mes plateformes et mes liens",
  "point-focal": "Le réseau mondial POINT FOCAL",
};

const communityUrl = "https://pointfocalapp.com";

const languages = [
  ["fr", "Français"], ["en", "English"], ["es", "Español"], ["pt", "Português"],
  ["ar", "العربية"], ["hi", "हिन्दी"], ["zh", "中文"], ["bn", "বাংলা"],
  ["ru", "Русский"], ["ja", "日本語"], ["pa", "ਪੰਜਾਬੀ"], ["de", "Deutsch"],
  ["jv", "Basa Jawa"], ["ko", "한국어"], ["te", "తెలుగు"], ["mr", "मराठी"],
  ["tr", "Türkçe"], ["ta", "தமிழ்"], ["ur", "اردو"], ["vi", "Tiếng Việt"],
] as const;

const communityLabels: Record<string, { button: string; subtitle: string }> = {
  fr: { button: "Rejoindre POINT FOCAL", subtitle: "La communauté mondiale" },
  en: { button: "Join POINT FOCAL", subtitle: "The global community" },
  es: { button: "Unirse a POINT FOCAL", subtitle: "La comunidad mundial" },
  pt: { button: "Juntar-se à POINT FOCAL", subtitle: "A comunidade mundial" },
  ar: { button: "انضم إلى POINT FOCAL", subtitle: "المجتمع العالمي" },
  hi: { button: "POINT FOCAL से जुड़ें", subtitle: "वैश्विक समुदाय" },
  zh: { button: "加入 POINT FOCAL", subtitle: "全球社区" },
  bn: { button: "POINT FOCAL-এ যোগ দিন", subtitle: "বিশ্বব্যাপী সম্প্রদায়" },
  ru: { button: "Присоединиться к POINT FOCAL", subtitle: "Мировое сообщество" },
  ja: { button: "POINT FOCALに参加", subtitle: "グローバルコミュニティ" },
  pa: { button: "POINT FOCAL ਨਾਲ ਜੁੜੋ", subtitle: "ਗਲੋਬਲ ਭਾਈਚਾਰਾ" },
  de: { button: "POINT FOCAL beitreten", subtitle: "Die globale Gemeinschaft" },
  jv: { button: "Gabung POINT FOCAL", subtitle: "Komunitas global" },
  ko: { button: "POINT FOCAL 가입하기", subtitle: "글로벌 커뮤니티" },
  te: { button: "POINT FOCALలో చేరండి", subtitle: "ప్రపంచ సమాజం" },
  mr: { button: "POINT FOCAL मध्ये सामील व्हा", subtitle: "जागतिक समुदाय" },
  tr: { button: "POINT FOCAL'a katıl", subtitle: "Küresel topluluk" },
  ta: { button: "POINT FOCAL-இல் சேருங்கள்", subtitle: "உலகளாவிய சமூகம்" },
  ur: { button: "POINT FOCAL میں شامل ہوں", subtitle: "عالمی برادری" },
  vi: { button: "Tham gia POINT FOCAL", subtitle: "Cộng đồng toàn cầu" },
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
  const communityText = communityLabels[language] || communityLabels.fr;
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
            <div className="secure-label"><span>✓</span> Espace sécurisé</div>
          </div>

          {active === "overview" ? <><GasBufferPanel /><MatrixPaymentPanel /><Overview onNavigate={selectSection} communityText={communityText} /></> : active === "platforms" ? <PlatformLinkPanel /> : <SectionPage section={active} communityText={communityText} />}
          <footer className="footer">
            <span>© {new Date().getFullYear()} POINT FOCAL MATRIX</span>
            <span>Une plateforme · Un parcours · Une communauté</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function Overview({ onNavigate, communityText }: { onNavigate: (id: SectionId) => void; communityText: { button: string; subtitle: string } }) {
  return (
    <>
      <section className="hero-card">
        <div className="hero-copy">
          <div className="hero-kicker">VOTRE PARCOURS COMMENCE ICI</div>
          <h2>Construisez votre progression,<br /><em>étape après étape.</em></h2>
          <p>Retrouvez vos informations, vos paiements et votre évolution dans un seul espace.</p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => onNavigate("level")}>Voir mon parcours <span>→</span></button>
            <a className="community-button" href={communityUrl} target="_blank" rel="noopener noreferrer">
              <strong>{communityText.button}</strong><small>{communityText.subtitle}</small>
            </a>
          </div>
        </div>
        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core">PF</div>
          <span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" />
        </div>
      </section>

      <div className="section-heading"><div><h2>Mon tableau de bord</h2><p>Les données réelles apparaîtront après connexion au backend.</p></div><span className="live-tag">APERÇU</span></div>

      <section className="stats-grid">
        <InfoCard label="NIVEAU ACTUEL" value="—" detail="En attente des données du compte" icon="▤" />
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
            <p>Les niveaux, dons et conditions seront chargés depuis les données officielles de votre compte.</p>
            <button className="text-button" onClick={() => onNavigate("level")}>Consulter les niveaux <span>→</span></button>
          </div>
        </div>
        <div className="panel quick-panel">
          <div className="panel-title"><div><h3>Accès rapides</h3><p>Les actions principales</p></div></div>
          <button className="quick-link" onClick={() => onNavigate("pay")}><span className="quick-icon">↗</span><span><b>Effectuer un paiement</b><small>Consulter les étapes de paiement</small></span><i>→</i></button>
          <button className="quick-link" onClick={() => onNavigate("transactions")}><span className="quick-icon">↔</span><span><b>Mes transactions</b><small>Consulter l'historique</small></span><i>→</i></button>
          <button className="quick-link" onClick={() => onNavigate("referrals")}><span className="quick-icon">♧</span><span><b>Mon réseau</b><small>Filleuls personnels et majeurs</small></span><i>→</i></button>
        </div>
      </section>
      <div className="notice"><span>i</span><p><strong>Information :</strong> cette première interface est une base de travail. Aucun paiement, retrait ou bonus n'est simulé ni confirmé à ce stade.</p></div>
    </>
  );
}

function InfoCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: string }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><strong className="stat-value">{value}</strong><small>{detail}</small></article>;
}

function SectionPage({ section, communityText }: { section: SectionId; communityText: { button: string; subtitle: string } }) {
  const descriptions: Record<SectionId, string> = {
    overview: "",
    pay: "Les instructions de paiement en BNB sur BNB Smart Chain seront affichées ici après raccordement au backend et au contrat.",
    level: "Consultez votre niveau, les dons attendus et les conditions de progression calculées par le système.",
    bonus: "Retrouvez les bonus de parrainage confirmés et leur historique.",
    withdraw: "Les informations de retrait, les frais éventuels et le statut des demandes seront affichés ici.",
    transactions: "Consultez l'historique vérifié de vos opérations et leurs confirmations blockchain.",
    referrals: "Retrouvez vos filleuls personnels et les membres majeurs de votre réseau.",
    guide: "Le guide expliquera l'inscription, les paiements, les niveaux, les règles et la sécurité.",
    settings: "Gérez vos informations de compte et vos préférences.",
    platforms: "Associez vos comptes POINT FOCAL APP et MATRIX.",
    "point-focal": "Rejoindre POINT FOCAL signifie créer votre compte sur le site officiel pointfocalapp.com. Il n’existe pas d’inscription communautaire séparée.",
  };
  return (
    <section className="placeholder-panel">
      <div className="placeholder-icon">{navigation.find((item) => item.id === section)?.icon}</div>
      <div className="eyebrow">MODULE EN PRÉPARATION</div>
      <h2>{titles[section]}</h2>
      <p>{descriptions[section]}</p>
      {section === "point-focal" && <a className="community-button community-button-large" href={communityUrl} target="_blank" rel="noopener noreferrer"><strong>{communityText.button}</strong><small>{communityText.subtitle}</small></a>}
      <div className="module-status"><span /> Interface en construction — connexion backend à venir</div>
    </section>
  );
}

export default App;