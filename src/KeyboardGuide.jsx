import {useEffect,useRef} from "react";
const keys=[["Tab / M","Switch J.A.R.V.I.S. / Ultron"],["J / U","Choose J.A.R.V.I.S. / Ultron"],["T / Space","Start, pause or resume timer"],["F","Toggle focus view"],["N","Focus the new task field"],["P","Focus audio controls"],["L","Open mission log"],["Ctrl / Cmd + K","Command palette"],["?","Keyboard shortcut guide"],["Shift + Tab","Normal backward keyboard navigation"],["Esc","Close dialogs / exit focus view"]];
export default function KeyboardGuide({enabled,tabMode,onEnabled,onTab,onClose}){
 const ref=useRef(null);
 useEffect(()=>{const d=ref.current;d.showModal();return()=>{if(d.open)d.close()}},[]);
 return <dialog className="keyboard-guide" ref={ref} aria-labelledby="keyboard-title" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
   <div className="keyboard-shell">
    <header><div><small>ORBIT / CONTROL LINK</small><h2 id="keyboard-title">Keyboard shortcuts</h2></div><button type="button" onClick={onClose} aria-label="Close keyboard guide">×</button></header>
    <div className="keyboard-options">
     <label><input type="checkbox" checked={enabled} onChange={e=>onEnabled(e.target.checked)}/> Single-key shortcuts</label>
     <label><input type="checkbox" checked={tabMode} disabled={!enabled} onChange={e=>onTab(e.target.checked)}/> Tab switches interface mode</label>
    </div>
    <dl>{keys.map(([key,label])=><div key={key}><dt><kbd>{key}</kbd></dt><dd>{label}</dd></div>)}</dl>
    <p>Tab switches modes from the dashboard background. In inputs, buttons and dialogs, Tab follows the regular focus order. Click empty dashboard space to return to shortcuts.</p>
   </div>
 </dialog>
}
