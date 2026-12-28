import { useId, useLayoutEffect, useRef, useState } from "react";

const clamp = n => Math.max(0, Math.min(1,n));
const mix = (a,b,p) => a+(b-a)*p;
const smooth = t => t*t*(3-2*t);
const route = (a,b,t) => a.map((x,i)=>mix(x,b[i],t).toFixed(2));
const path = (a,b,t,close=false) => {
 const v=route(a,b,t);
 return v.reduce((s,n,i)=>s+(i%2?" "+n:(i===0?"M":"L")+n),"")+(close?"Z":"");
};
const primary = [317,137,322,142,322,178,317,183];
const override = [304,92,315,103,315,217,304,228];
const rail = [298,160,304,160,316,160,316,160];
const railOverride = [310,126,304,134,304,186,310,194];
const inner = [265,157,270,158,270,162,265,163];
const innerOverride=[249,118,255,124,255,196,249,202];

function Particle({i,p,energy}) {
 const segment=i%12, row=Math.floor(i/12), base=segment*Math.PI/6;
 const stage=smooth(clamp((p-.07*(row%3))/(1-.14*(row%3))));
 const wave=Math.sin(Math.PI*stage);
 const joint=segment%2 ? (segment%4===1 ? -.52 : .52) : (row%2 ? -.11 : .11);
 const angle=base+joint*stage+wave*(row-1.5)*.105;
 const radius=mix(147+row*4, 145+row*4,stage)-wave*(17+row*5);
 const x=160+radius*Math.cos(angle),y=160+radius*Math.sin(angle);
 const size=1.3+row*.45;
 return <g transform={ "translate("+x.toFixed(2)+" "+y.toFixed(2)+") rotate("+(angle*180/Math.PI+stage*165)+")"} opacity={Math.pow(wave,1.3)*(.35+row*.13)} style={{color:"color-mix(in hsl increasing hue,#62f4ff,#ff7278 "+(clamp(stage+wave*(row-1.5)*.13)*100)+"%)"}}>
   <path d={"M"+(-size)+" "+(-size*.58)+"L0 "+(-size)+"L"+size+" "+(-size*.58)+"V"+(size*.58)+"L0 "+size+"L"+(-size)+" "+(size*.58)+"Z"} fill="currentColor" stroke="none"/>
   <path d={"M"+(-size)+" "+(-size*.58)+"L0 "+(-size)+"L"+size+" "+(-size*.58)} stroke="#fff" strokeWidth=".65" opacity=".85"/>
 </g>
}

// The SVG and the rest of the interface share the same continuous visual value.
// The timer, its progress clip, and all controls stay mounted and interactive.
export default function FlowReactor({fraction,ultron}) {
 const clipId=useId(),shadeId=useId();
 const svg=useRef(null);
 const [visual,setVisual]=useState(ultron?1:0);
 const current=useRef(visual);
 useLayoutEffect(()=>{
   const element=svg.current;
   if(!element)return;
   const view=element.ownerDocument.defaultView;
   const root=element.closest(".todo-page,.mini");
   const target=ultron?1:0, start=current.current;
   const media=view.matchMedia("(prefers-reduced-motion: reduce)");
   let frame=0,initialTime=null,done=false;
   const paint=(p,t)=>{
     current.current=p;
     root?.style.setProperty("--flow-mode",String(p));
     setVisual(p);
     if(root?.classList.contains("todo-page")) root.dispatchEvent(new view.CustomEvent("orbit-nano-frame",{detail:{t,start,target}}));
   };
   const finish=()=>{
     if(done)return;
     done=true;
     view.cancelAnimationFrame(frame);
     paint(target,1);
     root?.removeAttribute("data-flow-active");
   };
   const key=e=>{if(e.key==="Escape"&&!done)finish()};
   const reduced=()=>{if(media.matches)finish()};
   if(media.matches||Math.abs(target-start)<.001){finish();return}
   // If the selector is reversed mid-flight, the exact current geometry is reused.
   const duration=Math.max(340,1260*Math.abs(target-start));
   root?.setAttribute("data-flow-active","true");
   const tick=time=>{
     if(done)return;
     if(initialTime===null)initialTime=time;
     const t=clamp((time-initialTime)/duration);
     paint(mix(start,target,smooth(t)),t);
     if(t===1)finish();
     else frame=view.requestAnimationFrame(tick);
   };
   view.addEventListener("keydown",key);
   media.addEventListener?.("change",reduced);
   frame=view.requestAnimationFrame(tick);
   return ()=>{
     done=true;
     view.cancelAnimationFrame(frame);
     view.removeEventListener("keydown",key);
     media.removeEventListener?.("change",reduced);
     root?.removeAttribute("data-flow-active");
   };
 },[ultron]);

 const p=visual,energy=Math.sin(Math.PI*p);
 const angle=Math.min(fraction,.999999)*Math.PI*2;
 const sector="M160 160H320 A160 160 0 "+(fraction>.5?1:0)+" 1 "+(160+160*Math.cos(angle))+" "+(160+160*Math.sin(angle))+"Z";
 const dash=[mix(3.4,11,p),mix(.6,1,p)].join(" ");
 const bigDash=[mix(63,42,p),mix(4,18,p),mix(5,42,p),18].join(" ");
 return <svg ref={svg} className="flow-reactor" data-flow-position={p.toFixed(4)} viewBox="-15 -15 350 350" aria-hidden="true" fill="none" stroke="currentColor" style={{transform:"perspective(690px) rotateX("+(-energy*7)+"deg) rotateY("+(energy*11)+"deg) scale("+(1+.025*energy)+")"}}>
  <defs>
   <clipPath id={clipId}><path d={sector}/></clipPath>
   <linearGradient id={shadeId} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stopColor="currentColor" stopOpacity=".42"/>
    <stop offset="45%" stopColor="currentColor" stopOpacity=".08"/>
    <stop offset="100%" stopColor="currentColor" stopOpacity=".27"/>
   </linearGradient>
  </defs>
  <g transform="rotate(-90 160 160)">
   <g className="rotor">
    <circle cx="160" cy="160" r="148" strokeDasharray="1 3" pathLength="480" strokeWidth="5" opacity=".65"/>
    <circle cx="160" cy="160" r="155" strokeWidth="1.5" strokeDasharray={bigDash} pathLength="360"/>
    <circle cx="160" cy="160" r="140" strokeDasharray="14 6" pathLength="360" opacity=".65"/>
   </g>
   <g transform={"rotate("+(energy*8)+" 160 160)"}>
    {Array.from({length:12},(_,i)=>{
      const odd=i%2!==0;
      const delay=(i%6)*.025;
      const t=smooth(clamp((p-delay)/(1-2*delay)));
      const opacity=odd?Math.pow(1-t,1.4):1;
      const pull=odd?mix(0,-28,t):energy*2;
      const shape=odd?0:t;
      return <g className="flow-plate" key={i} transform={"rotate("+(i*30+(odd?Math.sin(Math.PI*t)*11:0))+" 160 160) translate("+pull+" 0)"} opacity={opacity} style={{color:"color-mix(in hsl increasing hue,#62f4ff,#ff7278 "+(t*100)+"%)"}}>
       <path d={path(primary,override,shape)} strokeWidth={mix(1,2,shape)} opacity={mix(.65,1,shape)}/>
       <path d={path(rail,railOverride,shape,true)} strokeWidth={mix(2,.7,shape)} fill="currentColor" fillOpacity={shape}/>
       <path d={path(inner,innerOverride,shape)} opacity={shape*.6}/>
       <path d={"M"+mix(315,320,shape)+" "+mix(160,138,shape)+"V"+mix(160,182,shape)} opacity={shape}/>
       <circle cx={mix(322,310,shape)} cy="160" r={mix(2,0,shape)} fill="currentColor"/>
       <path d="M267 160H275M268 155H272M268 165H272"/>
       {energy>.002&&<g opacity={energy*.85}>
         <path d={path([315,136,322,142,322,178,315,184],[303,91,316,103,316,217,303,229],shape,true)} fill={"url(#"+shadeId+")"} strokeWidth=".65"/>
         <path d={"M"+mix(315,303,shape)+" "+mix(136,91,shape)+"L"+mix(312,299,shape)+" "+mix(140,98,shape)+"V"+mix(180,222,shape)} strokeWidth="2.4" opacity=".42"/>
       </g>}
      </g>;
    })}
   </g>
   <circle cx="160" cy="160" r="132" opacity=".5"/>
   <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray={dash} opacity=".16"/>
   <g clipPath={"url(#"+clipId+")"}>
    <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth={10+2*energy} strokeDasharray={dash} className="charge"/>
    <circle cx="160" cy="160" r="113" strokeWidth="1.5"/>
   </g>
   <circle cx="160" cy="160" r="101" opacity=".45" strokeDasharray="1 2"/>
   <circle cx="160" cy="160" r="94" opacity=".5" strokeDasharray={mix(78,34,p)+" "+mix(12,26,p)} pathLength="360"/>
   {energy>.002&&<g className="flow-nanites">
    <circle cx="160" cy="160" r={140-16*energy} strokeWidth=".65" strokeDasharray="2 8" opacity={energy*.65}/>
    <circle cx="160" cy="160" r={151+8*energy} strokeDasharray="32 148" pathLength="360" strokeWidth="2" opacity={energy*.85} transform={"rotate("+(p*240)+" 160 160)"}/>
    {Array.from({length:48},(_,i)=><Particle key={i} i={i} p={p} energy={energy}/>)}
   </g>}
  </g>
 </svg>;
}
