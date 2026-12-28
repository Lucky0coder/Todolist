import {memo,useLayoutEffect,useRef} from "react";

// One shared timeline. The browser's actual --flow-mode CSSTransition is
// the master; every compositor-only child animation uses its start time,
// duration, easing, start value and end value (including reversal).
const texture="/liquid-chrome-mercury-v1.webp";
const energy=p=>4*p*(1-p);
const zones=[
 [".top-row .modes",20],[".timer-section",90],[".rest",150],
 [".mission-log",196],[".queue",242],[".orbit-tools",295]
];
function LiquidSurface(){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const surface=ref.current,root=surface.closest(".todo-page"),win=surface.ownerDocument.defaultView;
  if(!root||!win)return;
  const body=surface.querySelector(".liquid-surface-body");
  let active=[],pending=0;
  const reset=()=>{for(const a of active)a.cancel();active=[];surface.removeAttribute("data-liquid-live")};
  const master=()=>root.getAnimations().find(a=>a.transitionProperty==="--flow-mode");
  const begin=()=>{
   const clock=master();
   if(!clock||win.matchMedia("(prefers-reduced-motion: reduce)").matches){reset();return}
   const frames=clock.effect.getKeyframes(),timing=clock.effect.getComputedTiming();
   const start=Number(frames[0]["--flow-mode"]),target=Number(frames.at(-1)["--flow-mode"]);
   if(!Number.isFinite(start)||!Number.isFinite(target)||start===target){reset();return}
   const duration=Number(timing.duration);
   const ease=clock.effect.getTiming().easing||frames[0].easing||"linear";
   const sample=fn=>Array.from({length:13},(_,i)=>{
    const offset=i/12,p=start+(target-start)*offset;
    return {...fn(p,energy(p)),offset};
   });
   const previous=active;active=[];surface.setAttribute("data-liquid-live","true");
   const animate=(el,fn,label)=>{
    if(!el)return;
    const a=el.animate(sample(fn),{duration,easing:ease,fill:"both"});
    a.id="orbit-liquid-"+label;
    if(clock.startTime!==null)a.startTime=clock.startTime;
    else if(clock.currentTime!==null)a.currentTime=clock.currentTime;
    active.push(a);
   };
   animate(surface,(p,e)=>({opacity:.65*e}),"surface");
   animate(body,(p,e)=>({transform:"translateX("+((p-.5)*8)+"%) translateY("+((p-.5)*5)+"%) rotate("+(-9+18*p)+"deg) scaleX("+(.67+.39*e)+") scaleY("+(.76+.3*e)+")"}),"sheet");
   const mobile=win.innerWidth<=600;
   for(const [selector,phase] of zones)for(const el of root.querySelectorAll(selector)){
    animate(el,(p,e)=>{
      const wave=Math.sin((p*360+phase)*Math.PI/180);
      return {transform:"translateX("+((mobile?5:9)*e*wave)+"px) translateY("+((mobile?4:6)*e*wave)+"px) skewX("+((mobile?3:3.7)*e*wave)+"deg) scaleX("+(1-(mobile?.035:.042)*e)+") scaleY("+(1+.022*e*wave)+")"};
    },"zone");
   }
   // The new animations are admitted at the same visual state before the old
   // set is cancelled; a reversal never flashes back to an endpoint.
   for(const a of previous)a.cancel();
  };
  const run=e=>{if(e.target!==root||e.propertyName!=="--flow-mode")return;win.cancelAnimationFrame(pending);begin()};
  const end=e=>{if(e.target===root&&e.propertyName==="--flow-mode"&&master()?.playState!=="running")reset()};
  const cancelled=e=>{
   if(e.target!==root||e.propertyName!=="--flow-mode")return;
   win.cancelAnimationFrame(pending);
   pending=win.requestAnimationFrame(()=>{if(!master())reset()});
  };
  root.addEventListener("transitionrun",run);
  root.addEventListener("transitionend",end);
  root.addEventListener("transitioncancel",cancelled);
  return()=>{win.cancelAnimationFrame(pending);root.removeEventListener("transitionrun",run);root.removeEventListener("transitionend",end);root.removeEventListener("transitioncancel",cancelled);reset()};
 },[]);
 return <div ref={ref} className="liquid-surface" aria-hidden="true">
  <div className="liquid-surface-body"><img alt="" className="alloy-texture" src={texture} draggable="false" decoding="async"/></div>
 </div>
}
export default memo(LiquidSurface);

