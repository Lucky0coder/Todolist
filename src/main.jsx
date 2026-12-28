import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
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
