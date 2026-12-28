import {useEffect,useId,useRef} from "react";

// The browser animates a single inherited material value; nothing rerenders per frame.
// The same SVG path nodes remain mounted and morph from twelve plates to six.
export default function FlowReactor({fraction}) {
 const clipId=useId(),metalId=useId();
 const svg=useRef(null);
 useEffect(()=>{
   const el=svg.current,view=el?.ownerDocument.defaultView,root=el?.closest(".todo-page,.mini");
   if(!view||!root)return;
   const skip=e=>{
     if(e.key!=="Escape")return;
     const anims=root.getAnimations({subtree:true});
     if(!anims.some(a=>a.transitionProperty==="--flow-mode"))return;
     for(const a of anims)if(a.transitionProperty==="--flow-mode"||a.transitionProperty==="d"||a.transitionProperty==="stroke-dasharray")try{a.finish()}catch{}
   };
   view.addEventListener("keydown",skip);
   return()=>view.removeEventListener("keydown",skip);
 },[]);
 const angle=Math.min(fraction,.999999)*Math.PI*2;
 const sector="M160 160H320 A160 160 0 "+(fraction>.5?1:0)+" 1 "+(160+160*Math.cos(angle))+" "+(160+160*Math.sin(angle))+"Z";
 return <svg ref={svg} className="flow-reactor native-material" viewBox="-15 -15 350 350" aria-hidden="true" fill="none" stroke="currentColor">
  <defs>
   <clipPath id={clipId}><path d={sector}/></clipPath>
   <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stopColor="currentColor" stopOpacity=".2"/>
    <stop offset="46%" stopColor="currentColor" stopOpacity=".04"/>
    <stop offset="100%" stopColor="currentColor" stopOpacity=".11"/>
   </linearGradient>
  </defs>
  <g transform="rotate(-90 160 160)">
   <g className="rotor">
    <circle cx="160" cy="160" r="148" strokeDasharray="1 3" pathLength="480" strokeWidth="5" opacity=".65"/>
    <circle className="material-outer-dash" cx="160" cy="160" r="155" strokeWidth="1.5" strokeDasharray="63 4 5 18" pathLength="360"/>
    <circle cx="160" cy="160" r="140" strokeDasharray="14 6" pathLength="360" opacity=".65"/>
   </g>
   <g className="material-shell">
    {Array.from({length:12},(_,i)=>
      <g key={i} transform={"rotate("+i*30+" 160 160)"}>
       <g className={"material-plate"+(i%2?" material-retract":"")}>
        <path className="material-face" d="M317 137L322 142L322 178L317 183" strokeWidth="1.5"/>
        <path className="material-fin" d="M298 160L304 160L316 160L316 160Z" strokeWidth="1.5"/>
        <path className="material-inner" d="M265 157L270 158L270 162L265 163" strokeWidth="1.2"/>
        <path className="material-facet" d="M317 137L322 142L322 178L317 183Z" fill={"url(#"+metalId+")"} strokeWidth=".6" />
        <circle className="material-pin" cx="322" cy="160" r="2" fill="currentColor"/>
        <path className="material-ridge" d="M320 138V182"/>
        <g className="material-cells">
         {[0,1,2,3,4].map(j=><rect key={j} x="306" y={141+j*8} width="3" height="3" rx=".45" fill="currentColor" stroke="none"/>)}
        </g>
        <path d="M267 160H275M268 155H272M268 165H272"/>
       </g>
      </g>)}
   </g>
   <circle cx="160" cy="160" r="132" opacity=".5"/>
   <circle className="material-charge" cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray="3.4 .6" opacity=".16"/>
   <g clipPath={"url(#"+clipId+")"}>
    <circle className="material-charge charge" cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray="3.4 .6"/>
    <circle cx="160" cy="160" r="113" strokeWidth="1.5"/>
   </g>
   <circle cx="160" cy="160" r="101" opacity=".45" strokeDasharray="1 2"/>
   <circle className="material-inner-dash" cx="160" cy="160" r="94" opacity=".5" strokeDasharray="78 12" pathLength="360"/>
  </g>
 </svg>;
}
