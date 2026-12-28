import {useLayoutEffect,useRef} from "react";
import {cells} from "./naniteGeometry";
import {createWebGLRenderer,createCanvasRenderer} from "./naniteRenderer";

export default function NaniteReactor({fraction,ultron}){
 const host=useRef(null),gpu=useRef(null),cpu=useRef(null),api=useRef(null),latest=useRef(fraction);
 latest.current=fraction;
 useLayoutEffect(()=>{
  const node=host.current,root=node?.closest(".todo-page,.mini"),view=node?.ownerDocument.defaultView;
  if(!node||!root||!view)return;
  let renderer,canvas;
  function useFallback(){
   renderer?.dispose?.();gpu.current.hidden=true;cpu.current.hidden=false;canvas=cpu.current;
   renderer=createCanvasRenderer(canvas);node.dataset.renderer=renderer?.name||"unavailable";
  }
  try{renderer=createWebGLRenderer(gpu.current)}catch{renderer=null}
  if(renderer){canvas=gpu.current;gpu.current.hidden=false;cpu.current.hidden=true;node.dataset.renderer=renderer.name}
  else useFallback();
  node.dataset.particles=String(cells.length);
  let raf=0,clock=null,from=0,to=0,disposed=false;
  const readMode=()=>Math.max(0,Math.min(1,Number(view.getComputedStyle(root).getPropertyValue("--flow-mode"))||0));
  const sync=()=>{
   clock=root.getAnimations().find(x=>x.transitionProperty==="--flow-mode")||null;
   if(clock){const f=clock.effect.getKeyframes();from=Number(f[0]["--flow-mode"]);to=Number(f.at(-1)["--flow-mode"]);if(!Number.isFinite(from)||!Number.isFinite(to))clock=null;}
  };
  const paint=()=>{
   if(disposed||!renderer)return;
   if(!clock||clock.playState==="finished"||clock.playState==="idle")sync();
   let p;
   if(clock){const q=clock.effect.getComputedTiming().progress;if(q!==null&&Number.isFinite(q))p=from+(to-from)*q;}
   if(!Number.isFinite(p))p=readMode();
   p=Math.max(0,Math.min(1,p));
   renderer.draw(p,Math.max(0,Math.min(1,latest.current)));node.dataset.flowPosition=p.toFixed(4);
  };
  const tick=()=>{raf=0;paint();if(clock&&clock.playState==="running")raf=view.requestAnimationFrame(tick)};
  const schedule=()=>{if(!raf&&!disposed)raf=view.requestAnimationFrame(tick)};
  const resize=()=>{
   if(disposed||!renderer)return;
   const side=Math.max(1,Math.round(node.clientWidth*Math.min(1.5,view.devicePixelRatio||1)));
   if(canvas.width!==side||canvas.height!==side){canvas.width=side;canvas.height=side;renderer.resize()}
   paint();
  };
  const change=e=>{if(e.target!==root||e.propertyName!=="--flow-mode")return;sync();schedule()};
  const skip=e=>{if(e.key==="Escape"){sync();if(clock){try{clock.finish()}catch{}schedule()}}};
  const lost=e=>{e.preventDefault();useFallback();resize();schedule()};
  const observer=new view.ResizeObserver(resize);observer.observe(node);
  root.addEventListener("transitionrun",change);root.addEventListener("transitionend",change);root.addEventListener("transitioncancel",change);
  view.addEventListener("keydown",skip);gpu.current.addEventListener("webglcontextlost",lost);
  api.current={schedule,resize};resize();schedule();
  return()=>{
   disposed=true;view.cancelAnimationFrame(raf);observer.disconnect();root.removeEventListener("transitionrun",change);root.removeEventListener("transitionend",change);root.removeEventListener("transitioncancel",change);
   view.removeEventListener("keydown",skip);gpu.current?.removeEventListener("webglcontextlost",lost);renderer?.dispose?.();api.current=null;
  };
 },[]);
 useLayoutEffect(()=>{api.current?.schedule()},[fraction,ultron]);
 return <div ref={host} className="nanite-reactor" aria-hidden="true"><canvas ref={gpu}/><canvas ref={cpu} hidden/></div>;
}
