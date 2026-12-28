import { useEffect, useRef, useState } from "react";

export default function CommandPalette({ commands, onClose, onAdd }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const value = query.trim();
  const add = value.match(/^add\s+(.+)$/i)?.[1]?.trim();
  const matches = add ? [{id:"add",label:"Add task: "+add,subtitle:"New mission",run:()=>onAdd(add)}] : commands.filter(c=>!value || (c.label+" "+c.subtitle+" "+(c.keywords||"")).toLowerCase().includes(value.toLowerCase()));
  useEffect(()=>{
    const el=dialog.current;
    if(!el)return;
    el.showModal();
    input.current?.focus();
    return ()=>{if(el.open)el.close()};
  },[]);
  useEffect(()=>{setActive(0)},[query]);
  useEffect(()=>{
    dialog.current?.querySelector("[data-active=true]")?.scrollIntoView({block:"nearest"});
  },[active,query]);
  function choose(index) {
    const c=matches[index];
    if(!c)return;
    onClose();
    c.run();
  }
  function key(e){
    if(e.key==="ArrowDown" || e.key==="ArrowUp"){
      e.preventDefault();
      if(matches.length)setActive(i=>(i+(e.key==="ArrowDown"?1:-1)+matches.length)%matches.length);
    } else if(e.key==="Enter"){
      e.preventDefault();choose(Math.min(active,matches.length-1));
    }
  }
  return <dialog ref={dialog} className="command-palette" aria-label="Orbit command palette" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}}>
    <div className="command-shell">
      <header><span>ORBIT / COMMAND LINK</span><button type="button" onClick={onClose} aria-label="Close commands">×</button></header>
      <input ref={input} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={key} placeholder="Search commands or type add..." aria-label="Search commands" autoComplete="off"/>
      <div className="command-list" role="group" aria-label="Available commands">
        {matches.length ? matches.map((c,i)=><button type="button" key={c.id} data-active={i===active} onMouseEnter={()=>setActive(i)} onClick={()=>choose(i)}><span>{c.label}</span><small>{c.subtitle}</small></button>) : <p>No matching command. Type “add” followed by your new task.</p>}
      </div>
      <footer><span>↑ ↓ select • Enter execute</span><kbd>Esc</kbd></footer>
    </div>
  </dialog>
}

