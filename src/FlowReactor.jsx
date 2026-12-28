import {useEffect,useId,useRef} from "react";

function moltenBand(){
 const pts=Array.from({length:24},(_,i)=>{
  const a=i*Math.PI/12,r=121+5*Math.sin(6*a+.6)+2.4*Math.sin(3*a-.8);
  return [160+r*Math.cos(a),160+r*Math.sin(a)];
 });
 const f=n=>n.toFixed(2);
 let d="M"+pts[0].map(f).join(" ");
 for(let i=0;i<pts.length;i++){
  const a=pts[(i+pts.length-1)%pts.length],b=pts[i],c=pts[(i+1)%pts.length],e=pts[(i+2)%pts.length];
  const u=[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6],v=[c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6];
  d+="C"+u.map(f).join(" ")+" "+v.map(f).join(" ")+" "+c.map(f).join(" ");
 }
 return d+"Z";
}
const moltenPath=moltenBand();


// The browser animates a single inherited material value; nothing rerenders per frame.
// The same SVG path nodes remain mounted and morph from twelve plates to six.
export default function FlowReactor({fraction}) {
 const clipId=useId(),metalId=useId(),liquidId=useId();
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
   <linearGradient id={liquidId} x1="0" y1="0" x2="1" y2=".8">
    <stop offset="0%" stopColor="currentColor" stopOpacity=".06"/>
    <stop offset="32%" stopColor="currentColor" stopOpacity=".8"/>
    <stop offset="48%" stopColor="#fff" stopOpacity=".84"/>
    <stop offset="61%" stopColor="currentColor" stopOpacity=".82"/>
    <stop offset="100%" stopColor="currentColor" stopOpacity=".08"/>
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
        <path className="material-face" d="M317 137C319 138 321 140 322 142C325 153 325 167 322 178C321 180 319 182 317 183" strokeWidth="1.5"/>
        <path className="material-fin" d="M298 160C300 159 302 159 304 160C307 160 312 160 316 160C316 160 316 160 316 160Z" strokeWidth="1.5"/>
        <path className="material-inner" d="M265 157C267 157 269 157 270 158C271 159 271 161 270 162C269 163 267 163 265 163" strokeWidth="1.2"/>
        <path className="material-facet" d="M317 137C319 138 321 140 322 142C325 153 325 167 322 178C321 180 319 182 317 183Z" fill={"url(#"+metalId+")"} strokeWidth=".6" />
        <circle className="material-pin" cx="322" cy="160" r="2" fill="currentColor"/>
        <path className="material-ridge" d="M320 138V182"/>
        <g className="material-cells">
         {[0,1,2,3,4].map(j=><rect key={j} x="305" y={141+j*8} width="4" height="3" rx="1.4" fill="currentColor" stroke="none"/>)}
        </g>
        <path d="M267 160H275M268 155H272M268 165H272"/>
       </g>
      </g>)}
   </g>
   {/* Liquid alloy is an integral seam of the same reactor, not a screen effect. */}
   <g className="liquid-seams">
    {Array.from({length:6},(_,i)=><g key={i} transform={"rotate("+(i*60+30)+" 160 160)"}>
     <g className="liquid-seam">
      <path d="M290 83C304 99 319 123 318 146C317 169 312 190 295 211C285 220 287 207 292 195C304 171 305 158 303 144C301 117 282 102 290 83Z" fill={"url(#"+liquidId+")"} stroke="none"/>
      <path d="M293 94C312 122 315 143 311 162C307 183 301 199 294 205" stroke={"url(#"+liquidId+")"} strokeWidth="2.3" strokeLinecap="round"/>
      <path d="M299 109C298 129 310 150 305 179C302 191 295 199 292 206" stroke="currentColor" strokeWidth=".9" strokeLinecap="round"/>
     </g>
    </g>)}
   </g>
   <circle cx="160" cy="160" r="132" opacity=".5"/>
   <circle className="material-charge" cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray="3.4 .6" opacity=".16"/>
   <g clipPath={"url(#"+clipId+")"}>
    <circle className="material-charge charge" cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray="3.4 .6"/>
    <g className="liquid-core-band" fill="none">
      <path d={moltenPath} stroke="currentColor" strokeWidth="17" strokeOpacity=".28"/>
      <path d={moltenPath} stroke={"url(#"+liquidId+")"} strokeWidth="11.8" strokeLinecap="round"/>
      <path d={moltenPath} stroke="#f0feff" strokeWidth="2.2" strokeOpacity=".50" strokeLinecap="round"/>
    </g>
    <circle cx="160" cy="160" r="113" strokeWidth="1.5"/>
   </g>
   <circle cx="160" cy="160" r="101" opacity=".45" strokeDasharray="1 2"/>
   <circle className="material-inner-dash" cx="160" cy="160" r="94" opacity=".5" strokeDasharray="78 12" pathLength="360"/>
  </g>
 </svg>;
}
