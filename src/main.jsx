import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import SingleWindow from './SingleWindow.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SingleWindow><App /></SingleWindow>
  </StrictMode>,
)

// A new Vite entry filename also versions the offline cache after each deployment.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const register = () => {
    const release = new URL(import.meta.url).pathname.split("/").pop() || "v1";
    navigator.serviceWorker.register("/sw.js?v=" + encodeURIComponent(release), {
      scope: "/", updateViaCache: "none",
    }).catch(error => console.warn("Orbit offline setup unavailable", error));
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

window.addEventListener("pageshow", event => {
  if (event.persisted) window.location.reload();
});
window.launchQueue?.setConsumer(() => window.focus());
