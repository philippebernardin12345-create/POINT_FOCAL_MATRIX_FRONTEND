import { useEffect, useRef, useState } from "react";
type Widget = { render: (element: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void };
type TurnstileWindow = Window & { turnstile?: Widget };
let loader: Promise<Widget> | undefined;
function loadWidget(): Promise<Widget> {
  const w = window as TurnstileWindow;
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (!loader) loader = new Promise<Widget>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => w.turnstile ? resolve(w.turnstile) : reject(new Error("Turnstile indisponible"));
    script.onerror = () => { script.remove(); reject(new Error("Chargement Turnstile impossible")); };
    document.head.appendChild(script);
  }).catch(error => { loader = undefined; throw error; });
  return loader;
}
export default function Web3Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  callback.current = onToken;
  const [error, setError] = useState("");
  useEffect(() => {
    let disposed = false;
    let widget: Widget | undefined;
    let id: string | undefined;
    callback.current("");
    if (!siteKey) { setError("Vérification de sécurité non configurée."); return; }
    setError("");
    loadWidget().then(api => {
      if (disposed || !host.current) return;
      widget = api;
      id = api.render(host.current, {
        sitekey: siteKey, action: "matrix_register",
        callback: (token: string) => { if (!disposed) callback.current(token); },
        "expired-callback": () => { if (!disposed) callback.current(""); },
        "error-callback": () => { if (!disposed) { callback.current(""); setError("Vérification de sécurité impossible."); } }
      });
    }).catch(() => { if (!disposed) setError("Vérification de sécurité indisponible."); });
    return () => { disposed = true; if (widget && id !== undefined) widget.remove(id); };
  }, [siteKey]);
  return <div><div ref={host}/>{error && <p role="alert">{error}</p>}</div>;
}
