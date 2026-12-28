import { useEffect, useState } from "react";
import "./missions.css";

// Only the owner mounts App, so waiting windows never run effects or persist stale state.
export default function SingleWindow({ children }) {
  const [asked, setAsked] = useState(false);
  const [state, setState] = useState("checking");
  useEffect(() => {
    const abort = new AbortController();
    let release;
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("orbit-windows") : null;
    if (channel) channel.onmessage = () => {
      if (document.querySelector(".todo-page")) window.focus();
    };
    const enter = () => {
      if (abort.signal.aborted) return;
      setState("owner");
      return new Promise(resolve => { release = resolve; });
    };
    const key = "orbit-window-v1";
    const id = crypto.randomUUID?.() ?? Math.random().toString(36);
    let interval;
    function fallback() {
      if (abort.signal.aborted) return;
      // Older browsers have no atomic Web Lock. Recheck the lease before mounting.
      function check() {
        try {
          const lease = JSON.parse(localStorage.getItem(key) || "null");
          if (lease && lease.id !== id && lease.until > Date.now()) {
            setState("waiting");
            return;
          }
          localStorage.setItem(key, JSON.stringify({ id, until: Date.now() + 90000 }));
          if (lease?.id === id) setState("owner");
        } catch { setState("unavailable"); }
      }
      check();
      interval = setInterval(check, 1200);
      window.addEventListener("storage", e => { if (e.key === key) check(); }, {signal:abort.signal});
      document.addEventListener("visibilitychange", check, {signal:abort.signal});
    }
    if (navigator.locks) {
      const options = { signal:abort.signal };
      navigator.locks.request(key, { ...options, ifAvailable:true }, lock => {
        if (lock) return enter();
        if (!abort.signal.aborted) setState("waiting");
        return navigator.locks.request(key, options, enter);
      }).catch(() => fallback());
    } else fallback();

    const leave = () => {
      abort.abort();
      channel?.close();
      release?.();
      if (interval) {
        clearInterval(interval);
        try {
          if (JSON.parse(localStorage.getItem(key))?.id === id) localStorage.removeItem(key);
        } catch { /* storage unavailable */ }
      }
    };
    window.addEventListener("pagehide", leave, {signal:abort.signal});
    return leave;
  }, []);
  if (state === "owner") return children;
  if (state === "checking") return null;
  return <main className="orbit-wait">
    <h1>{state === "waiting" ? "Orbit is already open" : "Storage unavailable"}</h1>
    {state === "waiting" ? <>
      <p>Use the original window, or close it to continue here. Your timer will follow.</p>
      {typeof BroadcastChannel === "function" && <button onClick={() => {
        const channel = new BroadcastChannel("orbit-windows");
        channel.postMessage("focus");
        channel.close();
        setAsked(true);
      }}>Show original window</button>}
      {asked && <p role="status">If your browser blocks switching, select the original Orbit tab or app window.</p>}
    </> : <p>Allow local storage and reload to protect your timer.</p>}
  </main>;
}
