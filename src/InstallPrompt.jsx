import { useEffect, useState } from "react";

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export default function InstallPrompt() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const refresh = () => setInstalled(isStandalone());
    const capture = event => {
      event.preventDefault();
      setPrompt(event);
    };
    const finish = () => {
      setInstalled(true);
      setPrompt(null);
      setNotice("");
    };
    media.addEventListener("change", refresh);
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",finish);
    return () => {
      media.removeEventListener("change",refresh);
      window.removeEventListener("beforeinstallprompt",capture);
      window.removeEventListener("appinstalled",finish);
    };
  }, []);
  const install = async () => {
    if (!prompt) return;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setNotice(choice.outcome === "accepted" ? "Installation requested." : "Installation cancelled.");
    } catch {
      setNotice("Use your browser menu to install Orbit.");
    } finally {
      setPrompt(null);
    }
  };
  return <details className="orbit-install">
    <summary>{installed ? "Orbit app" : "Install Orbit"}</summary>
    {installed ? <p>Running as an installed app.</p> : <>
      <p>Open Orbit directly from your home screen or desktop. Offline use becomes available after the first successful online load.</p>
      {prompt ? <button type="button" onClick={install}>Install app</button> :
        <p>Open your browser menu and choose Install app or Add to home screen, if offered.</p>}
      {notice && <p role="status">{notice}</p>}
    </>}
  </details>;
}
