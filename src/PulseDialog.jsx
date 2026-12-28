import { useRef, useEffect } from "react";
import pulse from "./Pulse.html?raw";

export default function PulseDialog({ onClose, clock, phase }) {
  const dialog = useRef(null);
  const frame = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  function close() {
    frame.current?.contentWindow?.stopPulse?.();
    dialog.current.close();
    onClose();
  }
  return <dialog className="pulse-panel" ref={dialog} aria-labelledby="pulse-heading"
    onCancel={event => {event.preventDefault();close();}}>
    <header>
      <h2 id="pulse-heading">Pulse</h2>
      <span role="timer">{phase} · {clock}</span>
      <button onClick={close} aria-label="Close Pulse and stop audio">Close</button>
    </header>
    <iframe ref={frame} title="Pulse audio visualizer" allow="microphone; display-capture"
      srcDoc={pulse} onLoad={()=>{
        const doc=frame.current?.contentDocument;
        doc?.addEventListener("keydown", event => {
          if (event.key === "Escape") { event.preventDefault(); close(); }
        });
      }}/>
  </dialog>;
}
