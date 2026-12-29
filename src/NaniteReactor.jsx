import {useLayoutEffect,useRef} from "react";
import {cells} from "./naniteGeometry";
import {measureShockwave} from "./shockwaveGeometry";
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
  let raf=0,layoutRaf=0,clock=null,from=0,to=0,disposed=false,wave={span:1000,unit:1,x:175,y:175,width:350,height:350,targets:[],labels:[]};
  root.dataset.waveDirection=root.classList.contains("ultron")?"ultron":"jarvis";
  const readMode=()=>Math.max(0,Math.min(1,Number(view.getComputedStyle(root).getPropertyValue("--flow-mode"))||0));
  const sync=()=>{
   clock=root.getAnimations().find(x=>x.transitionProperty==="--flow-mode")||null;
   if(clock){const f=clock.effect.getKeyframes();from=Number(f[0]["--flow-mode"]);to=Number(f.at(-1)["--flow-mode"]);if(!Number.isFinite(from)||!Number.isFinite(to))clock=null;else if(from<.002||from>.998)root.dataset.waveDirection=to>from?"ultron":"jarvis";}
  };
  const reduced=view.matchMedia("(prefers-reduced-motion: reduce)"),flashes=new WeakMap();
  const paint=()=>{
   if(disposed||!renderer)return;
   if(!clock||clock.playState==="finished"||clock.playState==="idle")sync();
   let p;
   if(clock){const q=clock.effect.getComputedTiming().progress;if(q!==null&&Number.isFinite(q))p=from+(to-from)*q;}
   if(!Number.isFinite(p))p=readMode();
   p=Math.max(0,Math.min(1,p));
   if(!clock&&(p<.002||p>.998))root.dataset.waveDirection=p>.5?"ultron":"jarvis";const incoming=root.dataset.waveDirection==="ultron",q=incoming?p:1-p,radius=Math.min(1,q*q/.64)*wave.span*wave.unit;const moving=q>.001&&q<.999;
   if(root.dataset.waveMoving!==String(moving))root.dataset.waveMoving=String(moving);
   const reach=Math.min(1,q*q/.64),pixelRadius=radius/wave.unit;
   for(const label of wave.labels||[]){
     const r=Math.round(Math.min(label.far,Math.max(label.near,pixelRadius))*2)/2;
     if(label.last!==r){label.last=r;label.el.style.setProperty("--local-wave-radius",r+"px")}
   }
   // Colour is a material state, changed only on actual front crossings.
   // Other DOM styles are not recomputed with a new accent every frame.
   const pulses=[];
   for(const {el,threshold} of wave.targets||[]){
     const red=incoming?reach>=threshold:reach<threshold;
     const ink=red?"red":"cyan";
     if(el.dataset.waveInk!==ink){
       const had=el.dataset.waveInk;
       el.dataset.waveInk=ink;
       if(had&&moving&&el.matches("button,input")&&el!==view.document.activeElement&&!reduced.matches){
         pulses.push({el,red});
       }
     }
   }
   for(const {el,red} of pulses){
         const glow=red?"rgba(255,114,120,.27)":"rgba(98,244,255,.27)";
         flashes.get(el)?.cancel();
         const flash=el.animate([{boxShadow:"0 0 0 transparent"},{boxShadow:"0 0 14px "+glow,offset:.25},{boxShadow:"0 0 0 transparent"}],{duration:230,easing:"ease-out"});
         flash.id="orbit-ink-pulse";flashes.set(el,flash);
   }
   renderer.draw(p,Math.max(0,Math.min(1,latest.current)),radius,incoming,q,wave);node.dataset.flowPosition=p.toFixed(4);node.dataset.waveRadius=(radius/wave.unit).toFixed(1);
  };
  const tick=()=>{raf=0;paint();if(clock&&clock.playState==="running")raf=view.requestAnimationFrame(tick)};
  const schedule=()=>{if(!raf&&!disposed)raf=view.requestAnimationFrame(tick)};
  const resize=(immediate=false)=>{
   if(disposed||!renderer)return;
   wave=measureShockwave(root,node,view)||wave;
   const dpr=Math.min(1.25,view.devicePixelRatio||1,2048/Math.max(wave.width,wave.height));
   const w=Math.max(1,Math.round(wave.width*dpr)),h=Math.max(1,Math.round(wave.height*dpr));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;renderer.resize()}
   if(immediate)paint();else schedule();
  };
  const change=e=>{if(e.target!==root||e.propertyName!=="--flow-mode")return;sync();schedule()};
  const skip=e=>{if(e.key==="Escape"){sync();if(clock){try{clock.finish()}catch{}schedule()}}};
  const lost=e=>{e.preventDefault();useFallback();resize(true);schedule()};
  const queueLayout=()=>{if(!layoutRaf&&!disposed)layoutRaf=view.requestAnimationFrame(()=>{layoutRaf=0;resize()})};
  const observer=new view.ResizeObserver(queueLayout);observer.observe(node);observer.observe(root);
  const mutations=new view.MutationObserver(records=>{
   if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1)))queueLayout();
  });mutations.observe(root,{childList:true,subtree:true});
  root.addEventListener("transitionrun",change);root.addEventListener("transitionend",change);root.addEventListener("transitioncancel",change);
  view.addEventListener("keydown",skip);gpu.current.addEventListener("webglcontextlost",lost);
  api.current={schedule,resize};resize(true);schedule();
  return()=>{
   disposed=true;view.cancelAnimationFrame(raf);view.cancelAnimationFrame(layoutRaf);observer.disconnect();mutations.disconnect();root.removeEventListener("transitionrun",change);root.removeEventListener("transitionend",change);root.removeEventListener("transitioncancel",change);
   view.removeEventListener("keydown",skip);gpu.current?.removeEventListener("webglcontextlost",lost);renderer?.dispose?.();api.current=null;
  };
 },[]);
 useLayoutEffect(()=>{api.current?.schedule()},[fraction,ultron]);
 return <div ref={host} className="nanite-reactor" aria-hidden="true"><canvas ref={gpu}/><canvas ref={cpu} hidden/></div>;
}
