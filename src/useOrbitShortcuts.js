import {useEffect,useRef} from "react";

// The ordinary Tab order stays intact inside controls. Bare Tab is an optional
// dashboard shortcut, and Shift+Tab always starts keyboard navigation.
export function useOrbitShortcuts(actions,enabled,tabMode){
 const current=useRef({actions,enabled,tabMode});
 current.current={actions,enabled,tabMode};
 useEffect(()=>{
  function handle(e){
   if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||document.querySelector(".todo-page.orbit-closing,.todo-page.orbit-off"))return;
   const {actions:a,enabled,tabMode}=current.current;
   const key=e.key.toLowerCase(),target=e.target;
   if(document.querySelector(".pulse-panel[open],.keyboard-guide[open]"))return;
   if((e.ctrlKey||e.metaKey)&&key==="k"){e.preventDefault();a.palette();return}
   if(e.ctrlKey||e.metaKey||document.querySelector(".command-palette[open]"))return;
   if(target?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]"))return;
   const interactive=target?.closest?.("button,a[href],summary,[role=button],[tabindex]:not([tabindex='-1'])");
   if(key==="?"||(e.code==="Slash"&&e.shiftKey)){e.preventDefault();a.guide();return}
   if(!enabled||e.shiftKey)return;
   if(key==="tab"){if(!tabMode||interactive)return;e.preventDefault();a.mode();return}
   if(key===" "&&interactive)return;
   const run={"m":a.mode,"j":a.jarvis,"u":a.ultron,"t":a.timer," ":a.timer,"f":a.focus,"n":a.newTask,"p":a.pulse,"l":a.log}[key];
   if(run){e.preventDefault();run()}
  }
  window.addEventListener("keydown",handle);
  return ()=>window.removeEventListener("keydown",handle);
 },[]);
}
