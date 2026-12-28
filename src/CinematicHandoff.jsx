import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import CinematicReactor3D from "./CinematicReactor3D";

export default function CinematicHandoff({ shift, active, clock, running, onSkip, fallback }) {
  const stage = useRef(null);
  const [unavailable, setUnavailable] = useState(false);
  const [begin, setBegin] = useState(false);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [returnScale, setReturnScale] = useState(.8);
  const takeover=shift.target;
  const outgoing=takeover?"J.A.R.V.I.S.":"ULTRON";
  const incoming=takeover?"ULTRON":"J.A.R.V.I.S.";
  const stages=takeover
    ? ["CORE AUTHORITY REVOKED","NANITE REBUILD","ULTRON ONLINE"]
    : ["OVERRIDE NEUTRALIZED","REBUILDING CORE","J.A.R.V.I.S. ONLINE"];
  const unavailableCallback=useCallback(()=>{setUnavailable(true);setReady(true)},[]);
  const readyCallback=useCallback(()=>setReady(true),[]);
  useEffect(()=>{if(!active||begin)return;let second;const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>setBegin(true))});return()=>{cancelAnimationFrame(first);if(second)cancelAnimationFrame(second)}},[active,begin]);
  useLayoutEffect(()=>{setReady(active && unavailable);setLocked(false);setFinishing(false)},[active,shift.id,unavailable]);
  const lockedCallback=useCallback(()=>setLocked(true),[]);
  useEffect(()=>{if(!unavailable||!active)return;const lock=setTimeout(lockedCallback,2150);return()=>clearTimeout(lock)},[unavailable,active,shift.id,lockedCallback]);
  useEffect(()=>{if(!locked||!active)return;const hold=setTimeout(()=>setFinishing(true),170);return()=>clearTimeout(hold)},[locked,active,shift.id]);
  useEffect(()=>{if(!finishing||!active)return;const done=setTimeout(onSkip,550);return()=>clearTimeout(done)},[finishing,active,shift.id,onSkip]);
  useEffect(()=>{
    const el=stage.current;
    if(el?.clientWidth)setReturnScale(Math.max(.35,Math.min(1.25,shift.size/el.clientWidth)));
    if(!active)return;
    const escape=e=>{if(e.key==="Escape"){e.preventDefault();onSkip()}};
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[shift,active,onSkip]);
  const tx=Math.max(-innerWidth*.4,Math.min(innerWidth*.4,shift.x-innerWidth/2));
  const ty=Math.max(-innerHeight*.38,Math.min(innerHeight*.38,shift.y-innerHeight/2));
  return <div className={(active?"mode-handoff":"cinema-idle")+" cinematic-handoff "+(takeover?"to-ultron":"to-jarvis")+(ready?" cinema-ready":" cinema-initializing")+(locked?" cinema-locked":"")+(finishing?" cinema-finishing":"")} aria-hidden={!active} style={{"--return-x":tx+"px","--return-y":ty+"px","--return-scale":returnScale}}>
    <div className="cinema-blackout"/>
    <div className="cinema-vignette" aria-hidden="true"/>
    <div className="cinema-floor" aria-hidden="true"/>
    <div className="cinema-sweep" aria-hidden="true"/>
    {active && !ready && <div className="cinema-loading" role="status"><i/>INITIALIZING 3D CORE</div>}
    <div className="cinema-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    <div className="cinema-top">
      <div><span>ORBIT / CORE SYSTEMS</span><b>{takeover?"OVERRIDE PROTOCOL":"RESTORATION PROTOCOL"}</b></div>
      <div className="cinema-time"><span>MISSION TIMER {running?"ACTIVE":"STANDBY"}</span><b>{clock}</b></div>
      <button type="button" className="cinema-skip" tabIndex={active?0:-1} onClick={onSkip} aria-label="Skip mode animation">Skip <kbd>Esc</kbd></button>
    </div>
    <div className="cinema-stage" ref={stage}>
      <div className="cinema-ambient"/>
      <div className="cinema-orbit orbit-one" aria-hidden="true"/>
      <div className="cinema-orbit orbit-two" aria-hidden="true"/>
      <div className="cinema-orbit orbit-three" aria-hidden="true"/>
      <div className="cinema-model">{unavailable ? fallback : begin ? <CinematicReactor3D target={takeover} duration={2600} active={active} transitionId={shift.id} onUnavailable={unavailableCallback} onReady={readyCallback} onLocked={lockedCallback}/> : null}</div>
      <div className="cinema-reticle" aria-hidden="true"><i/><i/><i/><i/></div>
    </div>
    <div className="cinema-side cinema-left" aria-hidden="true"><span>OUTGOING</span><strong>{outgoing}</strong><i/><i/><i/><span>CORE LINK / RELEASE</span></div>
    <div className="cinema-side cinema-right" aria-hidden="true"><span>INCOMING</span><strong>{incoming}</strong><i/><i/><i/><span>CORE LINK / REBUILD</span></div>
    <div className="cinema-bottom" role="status" aria-live="polite">
      <span className="cinema-route">{outgoing} <i/> {incoming}</span>
      <div className="cinema-phase" aria-hidden="true">{stages.map((label,i)=><b key={i}>{label}</b>)}</div>
      <span className="sr-only">Switching to {incoming}. Timer remains unchanged.</span>
      <div className="cinema-progress"><i/></div>
      <div className="cinema-step-labels" aria-hidden="true"><span>01 RELEASE</span><span>02 REBUILD</span><span>03 ONLINE</span></div>
    </div>
  </div>;
}

