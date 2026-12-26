import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import Web3WalletPreview from "./components/Web3WalletPreview";
import AuthGate from "./components/AuthGate";
import "./styles.css";
import "./auth.css";

// Explicit build-time opt-in; the default remains the existing login.
const previewEnabled = import.meta.env.VITE_MATRIX_WEB3_PREVIEW === "true";
const previewUrl = import.meta.env.VITE_MATRIX_WEB3_TEST_SUPABASE_URL;
const isolatedPreview = previewEnabled && Boolean(previewUrl) &&
  previewUrl === import.meta.env.VITE_SUPABASE_URL &&
  !String(previewUrl).includes("akenayvgobtwllbhgodo");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {previewEnabled ? (isolatedPreview ?
      <Web3WalletPreview siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ""} projectId={import.meta.env.VITE_WALLETCONNECT_PROJECT_ID ?? ""}/> :
      <p role="alert">Aperçu Web3 bloqué : configurez un projet Supabase de test distinct.</p>) :
      <AuthGate><App /></AuthGate>}
  </React.StrictMode>,
);
