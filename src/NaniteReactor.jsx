import {useLayoutEffect,useRef} from "react";
import {cells} from "./naniteGeometry";
import {measureShockwave,sweepCut} from "./shockwaveGeometry";
import {createWebGLRenderer,createCanvasRenderer} from "./naniteRenderer";

export default function NaniteReactor({fraction,ultron,pulseSignal}){
 const host=useRef(null),gpu=useRef(null),cpu=useRef(null),api=useRef(null),latest=useRef(fraction),silent=useRef({level:0,bands:new Float32Array(12)});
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
  let raf=0,layoutRaf=0,idleTimer=0,angle=0,lastTime=view.performance.now(),visible=true,settled=null,clock=null,from=0,to=0,disposed=false,wave={span:1000,unit:1,x:175,y:175,width:350,height:350,targets:[],labels:[]};
  root.dataset.waveDirection=root.classList.contains("ultron")?"ultron":"jarvis";root.dataset.sweepDirection=root.dataset.waveDirection;
  const readMode=()=>Math.max(0,Math.min(1,Number(view.getComputedStyle(root).getPropertyValue("--flow-mode"))||0));
  const sync=()=>{
   clock=root.getAnimations().find(x=>x.transitionProperty==="--flow-mode")||null;
   if(clock){const f=clock.effect.getKeyframes();from=Number(f[0]["--flow-mode"]);to=Number(f.at(-1)["--flow-mode"]);if(!Number.isFinite(from)||!Number.isFinite(to))clock=null;else {root.dataset.sweepDirection=to>from?"ultron":"jarvis";if(from<.002||from>.998)root.dataset.waveDirection=to>from?"ultron":"jarvis";}}
  };
  const reduced=view.matchMedia("(prefers-reduced-motion: reduce)");
  const draw=(p,radius,incoming,q)=>{
   const now=view.performance.now(),dt=Math.min(.12,Math.max(0,(now-lastTime)/1000));lastTime=now;
   if(!reduced.matches&&visible&&!view.document.hidden){
    const running=node.closest('[data-running=true]')!==null;
    angle=(angle+dt*(running?.26:.15)*(1-2*p)+Math.PI*2)%(Math.PI*2);
   }
   const signal=!view.document.hidden&&root.classList.contains("focus-view")&&pulseSignal?pulseSignal.current:silent.current;
   renderer.draw(p,Math.max(0,Math.min(1,latest.current)),radius,incoming,q,wave,angle,signal,sweepCut(p,wave.coreStart??.15));
   node.dataset.pulseLevel=signal.level.toFixed(3);
   node.dataset.ambientAngle=angle.toFixed(4);
  };
  const paint=()=>{
   if(disposed||!renderer)return;
   if(!clock||clock.playState==="finished"||clock.playState==="idle")sync();
   let p;
   if(clock){const q=clock.effect.getComputedTiming().progress;if(q!==null&&Number.isFinite(q))p=from+(to-from)*q;}
   if(!Number.isFinite(p))p=readMode();
   p=Math.max(0,Math.min(1,p));
   if(!clock&&(p<.002||p>.998))root.dataset.waveDirection=p>.5?"ultron":"jarvis";const incoming=root.dataset.waveDirection==="ultron",q=incoming?p:1-p,radius=Math.min(1,q*q/.64)*wave.span*wave.unit;const moving=q>.001&&q<.999;
   if(root.dataset.waveMoving!==String(moving))root.dataset.waveMoving=String(moving);
   // A single magnetic transfer. Accent light falls to neutral at the
   // handoff point, then returns in the other palette. Radial delay gives
   // the surrounding instrument panels a coherent re-energising ripple.
   const ease=x=>x*x*(3-2*x);
   for(const target of wave.targets||[]){
     const {el,threshold=.49}=target,d=Math.min(1,Math.abs(p-threshold)/.20);
     if(target.isSelector){const seat=Math.round(p*1000)/1000;if(target.lastSeat!==seat){target.lastSeat=seat;el.style.setProperty("--mode-seat",String(seat))}}
     const level=Math.round(ease(d)*24)/24;
     const shape=Math.round(ease(Math.max(0,Math.min(1,(p-threshold+.20)/.40)))*24)/24;
     const ink=p>=threshold?"red":"cyan",active=String(d<1);
     const key=level+"|"+shape+"|"+ink+"|"+active;
     if(target.lastIris===key)continue;
     target.lastIris=key;
     if(el.dataset.waveInk!==ink)el.dataset.waveInk=ink;
     if(el.dataset.irisActive!==active)el.dataset.irisActive=active;
     if(active==="true"){el.style.setProperty("--iris-level",String(level));el.style.setProperty("--iris-shape",String(shape))}
   }
   node.dataset.irisCompression=Math.sin(Math.PI*p).toFixed(4);
   const lock=ease(Math.max(0,Math.min(1,(q-.68)/.16)))*(1-ease(Math.max(0,Math.min(1,(q-.87)/.13))));
   if(node.dataset.irisLock!==lock.toFixed(3))node.dataset.irisLock=lock.toFixed(3);
   draw(p,radius,incoming,q);settled={p,radius,incoming,q};node.dataset.flowPosition=p.toFixed(4);node.dataset.waveRadius=(radius/wave.unit).toFixed(1);
  };
  const idle=()=>{
   if(disposed||!visible||view.document.hidden||!settled)return;
   idleTimer=view.setTimeout(()=>{idleTimer=0;if(!raf&&!disposed)raf=view.requestAnimationFrame(()=>{
     raf=0;if(disposed)return;
     if(clock&&clock.playState==="running"){tick();return}
     if(visible&&!view.document.hidden&&settled&&(!reduced.matches||pulseSignal?.current.active||Number(node.dataset.pulseLevel)>0)){const {p,radius,incoming,q}=settled;draw(p,radius,incoming,q)}
     idle();
   })},reduced.matches?100:renderer.name==="canvas2d"?65:32);
  };
  const tick=()=>{raf=0;paint();if(clock&&clock.playState==="running")raf=view.requestAnimationFrame(tick);else if(!clock||clock.playState!=="paused")idle()};
  const schedule=()=>{view.clearTimeout(idleTimer);idleTimer=0;if(!raf&&!disposed)raf=view.requestAnimationFrame(tick)};
  const visibility=()=>{lastTime=view.performance.now();view.clearTimeout(idleTimer);idleTimer=0;if(!view.document.hidden)schedule()};
  const intersection=new view.IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;visibility()});intersection.observe(node);
  view.document.addEventListener("visibilitychange",visibility);reduced.addEventListener("change",visibility);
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
   disposed=true;view.clearTimeout(idleTimer);intersection.disconnect();view.document.removeEventListener("visibilitychange",visibility);reduced.removeEventListener("change",visibility);view.cancelAnimationFrame(raf);view.cancelAnimationFrame(layoutRaf);observer.disconnect();mutations.disconnect();root.removeEventListener("transitionrun",change);root.removeEventListener("transitionend",change);root.removeEventListener("transitioncancel",change);
   view.removeEventListener("keydown",skip);gpu.current?.removeEventListener("webglcontextlost",lost);renderer?.dispose?.();api.current=null;
  };
 },[]);
 useLayoutEffect(()=>{api.current?.schedule()},[fraction,ultron]);
 return <div ref={host} className="nanite-reactor" aria-hidden="true"><canvas ref={gpu}/><canvas ref={cpu} hidden/></div>;
}
