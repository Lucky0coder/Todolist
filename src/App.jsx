import PulseDialog from "./PulseDialog";
import { GoalPicker, ThoughtPad, Rest, MissionHistory } from "./Missions";
import { createPortal } from "react-dom";

import { useState, useEffect, useRef, useId, useMemo, useCallback } from "react";
import "./App.css";
import "./bg.css";
import CommandPalette from "./CommandPalette";
import CinematicHandoff from "./CinematicHandoff";
import InstallPrompt from "./InstallPrompt";
import OrbitBackup from "./OrbitBackup";

const defaultDurations = { Focus: 1500000, Break: 300000 };
const durationValue = (value, fallback, max) => Number.isInteger(value / 60000) && value >= 60000 && value <= max * 60000 ? value : fallback;
const getDurations = config => ({ Focus: durationValue(config?.Focus, defaultDurations.Focus, 180), Break: durationValue(config?.Break, defaultDurations.Break, 60) });
const sessionMinutes = session => Number.isFinite(session.minutes) && session.minutes > 0 ? session.minutes : 25;
const localDate = date => { const d = new Date(date); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-"); };
const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value+"T00:00:00").getTime());
const cueAfterTen = duration => duration > 600000 ? duration - 600000 : null;


function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

const dayKey = time => new Date(time).toDateString();
const initial = { phase: "Focus", left: defaultDurations.Focus, deadline: null, taskId: null };

function Reactor({ fraction, ultron }) {
  const clipId = useId();
  const teeth = ultron ? 6 : 12;
  const segments = ultron ? "11 1" : "3.4 .6";
  return <svg viewBox="-15 -15 350 350" aria-hidden="true" fill="none" stroke="currentColor">
    <defs><clipPath id={clipId}><path d={sector(fraction)} /></clipPath></defs>
    <g transform="rotate(-90 160 160)">
      <g className="rotor">
        <circle cx="160" cy="160" r="148" strokeDasharray="1 3" pathLength="480" strokeWidth="5" opacity=".65"/>
        <circle cx="160" cy="160" r="155" strokeWidth="1.5" strokeDasharray={ultron ? "42 18" : "63 4 5 18"} pathLength="360"/>
        <circle cx="160" cy="160" r="140" strokeDasharray="14 6" pathLength="360" opacity=".65"/>
      </g>
      {Array.from({length:teeth},(_,i)=>
        <g key={i} transform={"rotate(" + i*360/teeth + " 160 160)"}><g className="tooth-shutter" style={{"--tooth-delay":i*34+"ms"}}>
          {ultron ? <>
            <path d="M304 92L315 103V217L304 228M320 138V182" strokeWidth="2"/>
            <path d="M310 126L304 134V186L310 194Z" fill="currentColor"/>
            <path d="M249 118L255 124V196L249 202" opacity=".6"/>
          </> : <>
            <path d="M317 137L322 142V178L317 183" opacity=".65"/>
            <path d="M298 160H316" strokeWidth="2"/>
            <circle cx="322" cy="160" r="2" fill="currentColor"/>
          </>}
          <path d="M267 160H275M268 155H272M268 165H272" />
        </g></g>)}
      <circle cx="160" cy="160" r="132" opacity=".5"/>
      <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray={segments} opacity=".16"/>
      <g clipPath={"url(#"+clipId+")"}>
        <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray={segments} className="charge"/>
        <circle cx="160" cy="160" r="113" strokeWidth="1.5"/>
      </g>
      <circle cx="160" cy="160" r="101" opacity=".45" strokeDasharray="1 2"/>
      <circle cx="160" cy="160" r="94" opacity=".5" strokeDasharray={ultron ? "34 26" : "78 12"} pathLength="360"/>
    </g>
  </svg>
}

// A short-lived, deterministic nanotech swarm. It never alters the timer or stored user data.
function NanoSwarm({ target }) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext("2d", { alpha:true });
    if (!ctx) return;
    const width = el.clientWidth, height = el.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = Math.round(width*dpr); el.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const cx=width/2, cy=height/2, radius=Math.min(width,height)*.294, tau=Math.PI*2;
    const count = width < 680 ? 650 : 960;
    let seed=target?480127:710513;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const lerp=(a,b,t)=>a+(b-a)*t;
    const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
    const polygon=(a)=>Math.cos(Math.PI/6)/Math.cos(((a+Math.PI/6)% (Math.PI/3)+Math.PI/3)%(Math.PI/3)-Math.PI/6);
    const point=(a,band,isUltron,offset)=>{
      if(band<.51) return (isUltron?.89:.88)+offset*.065;
      if(band<.71) return (isUltron?.75:.74)+offset*.035;
      if(band<.90) return (isUltron?.98*polygon(a):.98)+offset*.034;
      return (isUltron?.59*polygon(a):.57)+offset*.035;
    };
    const particles=Array.from({length:count},(_,i)=>{
      const a=rand()*tau, band=rand(), q=rand()-.5;
      const source=point(a,band,!target,q);
      const seats=target?6:12;
      const seam=Math.round(a/tau*seats)*tau/seats;
      const b=(band>.71 && band<.90)?seam+(rand()-.5)*.22:a+(rand()-.5)*.065;
      const dest=point(b,band,target,q);
      return {a,b,source,dest,band,q,delay:(a/tau)*.105+rand()*.058,twist:(target?-1:1)*(1.15+rand()*1.9),orbit:1.13+rand()*.45,phase:rand()*tau,scale:(i<130?2.2+rand()*2.2:.55+rand()*1.7),large:i<130,glint:rand(), px:null,py:null};
    });
    const sourceColor=target?[79,242,255]:[255,73,93];
    const targetColor=target?[255,53,77]:[66,232,255];
    // Interlocking lattice: plate positions form continuous rings instead of independent sparks.
    const rows=width<680?5:6, slots=width<680?86:112;
    const tiles=Array.from({length:rows*slots},(_,i)=>{
      const row=Math.floor(i/slots), slot=i%slots, a=(slot+(row%2)*.5)/slots*tau;
      const band=.59+row*.082+(rand()-.5)*.017;
      const from=(target ? 1 : polygon(a)) * band;
      const to=(target ? polygon(a) : 1) * band;
      return {row,slot,a,from,to,phase:(slot/slots + row*.042)%1,tilt:(rand()-.5)*.9,facet:.65+rand()*.45};
    });
    const materialSize=radius*2*Math.PI/slots*.85;
    const duration=2240;let start=null,frame=0, stopped=false;
    const ttLight=(t,target)=>-Math.PI/2+(target?-1:1)*t*tau*1.6;
    const paint=(stamp)=>{
      if(stopped)return;
      if(start===null)start=stamp;
      const t=Math.min(1,(stamp-start)/duration);
      ctx.clearRect(0,0,width,height);
      const energy=Math.sin(Math.PI*Math.min(1,t))*Math.sin(Math.PI*Math.min(1,t));
      const wave=smooth((t-.14)/.40)*(1-smooth((t-.48)/.41));
      // A soft, continuous field behind the solid platelets, not a full-screen flash.
      if(energy>.015){
        const haze=ctx.createRadialGradient(cx,cy,radius*.55,cx,cy,radius*1.68);
        haze.addColorStop(0,"rgba(0,0,0,0)");
        haze.addColorStop(.43,target?"rgba(255,45,67,"+(energy*.10)+")":"rgba(50,219,255,"+(energy*.095)+")");
        haze.addColorStop(1,"rgba(0,0,0,0)");ctx.fillStyle=haze;ctx.fillRect(0,0,width,height);
      }
      for(const p of particles){
        const tt=Math.max(0,Math.min(1,(t-p.delay*.65)/(1-p.delay*.60)));
        const release=smooth(tt/.28), travel=smooth((tt-.13)/.48), lock=smooth((tt-.43)/.34);
        const orbitWeight=Math.sin(Math.PI*Math.min(1,Math.max(0,(tt-.07)/.82)))*.80;
        const spin=p.twist*travel*(1-lock);
        const theta=p.a+delta(p.a,p.b)*lock+spin;
        const ripple=Math.sin(p.phase+tt*11)*.10*orbitWeight;
        const r=lerp(lerp(p.source,lerp(p.orbit,1.27,.55),release),p.dest,lock)+ripple;
        const curl=(target?-1:1)*Math.sin(p.phase+tt*8)*radius*.12*orbitWeight;
        const x=cx+Math.cos(theta)*radius*r+Math.sin(theta)*curl;
        const y=cy+Math.sin(theta)*radius*r-Math.cos(theta)*curl;
        const hue=smooth((tt-.23)/.46);
        const rgb=sourceColor.map((v,i)=>Math.round(lerp(v,targetColor[i],hue)));
        const fade=smooth(tt/.15)*(1-smooth((tt-.85)/.15));
        const alpha=fade*(.48+p.glint*.42);
        if(alpha<.008)continue;
        const color="rgb("+rgb.join(",")+")";
        // Velocity tails turn drifting platelets into coherent nanite streams.
        if(p.px!==null && orbitWeight>.12 && (p.large||p.glint>.73)){
          ctx.globalAlpha=alpha*orbitWeight*.48;ctx.strokeStyle=color;ctx.lineWidth=p.large?1.15:.58;
          const dx=p.px-x,dy=p.py-y,stretch=Math.min(3.2,radius*.18/Math.max(.001,Math.hypot(dx,dy)));ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*stretch,y+dy*stretch);ctx.stroke();
        }
        p.px=x;p.py=y;
        ctx.save();ctx.translate(x,y);ctx.rotate(theta+Math.PI/2+p.phase*(1-lock)*.42);
        ctx.globalAlpha=alpha;
        if(p.large){
          const k=p.scale*(.82+orbitWeight*.32);
          // Graphite micro-plates have a bevel and an emissive leading edge.
          ctx.fillStyle=target?"#2a151b":"#0e2632";ctx.strokeStyle=color;ctx.lineWidth=.7;
          ctx.beginPath();ctx.moveTo(-k,-k*.53);ctx.lineTo(k*.85,-k*.53);ctx.lineTo(k,k*.2);ctx.lineTo(k*.47,k*.6);ctx.lineTo(-k*.9,k*.52);ctx.closePath();ctx.fill();ctx.stroke();
          ctx.globalAlpha=alpha*.68;ctx.fillStyle=color;ctx.fillRect(-k*.65,-k*.33,k*1.1,.75);
        }else{
          ctx.fillStyle=color;ctx.fillRect(-p.scale*.7,-p.scale*.36,p.scale*1.55,p.scale*.72);
        }
        ctx.restore();
      }
      // Three-dimensional facets: actual directional normals, depth ordering and metallic face shading.
      // The lattice rolls out in a coherent helix, changes colour at the material front, then locks in place.
      const states=[];
      for(const tile of tiles){
        const dir=target?-1:1, slotPhase=target?tile.phase:1-tile.phase;
        const tt=Math.max(0,Math.min(1,(t-slotPhase*.12)/(1-.12)));
        const release=smooth((tt-.07)/.24), settle=smooth((tt-.45)/.30);
        const env=Math.sin(Math.PI*Math.max(0,Math.min(1,(tt-.04)/.88)));
        const alpha=smooth(tt/.13)*(1-smooth((tt-.85)/.15));
        if(alpha<.01)continue;
        const bend=(tile.row-rows/2)*.16;
        const angle=tile.a+dir*(1.01+bend)*release*(1-settle);
        const r=lerp(tile.from,tile.to,settle)+env*(.20+.11*Math.sin(tile.a*3+tile.row*.55+tt*6)+.04*Math.sin(tile.a*8+tile.row*1.1));
        const z=radius*.68*env*Math.sin(angle+tile.row*.62+dir*tt*4.6);
        const persp=1/(1+z/(radius*4));
        const x=cx+Math.cos(angle)*r*radius*persp;
        const y=cy+Math.sin(angle)*r*radius*persp*(1-.13*env)+z*.13;
        const flip=tile.tilt+env*(Math.sin(tile.a*2+tile.row*.52+tt*8));
        const hue=smooth((tt-.27+Math.sin(tile.a+dir*tt*4)*.07)/.27);
        states.push({tile,angle,z,persp,x,y,flip,alpha,hue,env,settle});
      }
      states.sort((a,b)=>b.z-a.z);
      for(const q of states){
        const light=.48+.52*Math.cos(q.angle-ttLight(t,target)+q.flip*.8);
        const rgb=sourceColor.map((v,i)=>Math.round(lerp(v,targetColor[i],q.hue)));
        const glint=Math.max(0,Math.cos(q.angle-ttLight(t,target)+.3))**7;
        const h=materialSize*(.34+.085*q.persp)*q.tile.facet, w=materialSize*(.46+.10*q.persp)*q.tile.facet;
        const depth=(1.3+q.env*2.1)*q.persp, squish=Math.max(.33,Math.abs(Math.cos(q.flip)));
        const metal=Math.round(16+46*light+66*glint), face="rgb("+[metal,metal+7,metal+14].join(",")+")";
        ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.angle+Math.PI/2+q.flip*.28);ctx.scale(q.persp,q.persp*squish);
        ctx.globalAlpha=q.alpha*.97;
        // The side-wall and chamfer give the plate visible volume instead of wireframe outlines.
        ctx.fillStyle=target?"#230d14":"#0a1d28";ctx.beginPath();ctx.moveTo(-w,-h);ctx.lineTo(w,-h);ctx.lineTo(w+depth,h+depth);ctx.lineTo(-w+depth,h+depth);ctx.closePath();ctx.fill();
        ctx.fillStyle=face;ctx.strokeStyle="rgba("+rgb.join(",")+",.70)";ctx.lineWidth=.62;
        ctx.beginPath();ctx.moveTo(-w,-h*.57);ctx.lineTo(-w*.55,-h);ctx.lineTo(w*.72,-h);ctx.lineTo(w,-h*.45);ctx.lineTo(w*.84,h*.62);ctx.lineTo(w*.40,h);ctx.lineTo(-w*.76,h);ctx.lineTo(-w,h*.45);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle="rgba(5,9,14,.42)";ctx.beginPath();ctx.moveTo(-w*.72,-h*.35);ctx.lineTo(w*.64,-h*.35);ctx.lineTo(w*.48,h*.25);ctx.lineTo(-w*.5,h*.25);ctx.closePath();ctx.fill();
        ctx.globalAlpha=q.alpha*(.47+glint*.5);ctx.strokeStyle="rgb("+rgb.join(",")+")";ctx.lineWidth=1.1;
        ctx.beginPath();ctx.moveTo(-w*.60,-h*.54);ctx.lineTo(w*.5,-h*.54);ctx.stroke();
        ctx.globalAlpha=q.alpha*.20+q.alpha*glint*.50;ctx.strokeStyle="#e8f4ff";ctx.lineWidth=.82;
        ctx.beginPath();ctx.moveTo(-w*.5,-h*.81);ctx.lineTo(w*.60,-h*.81);ctx.stroke();
        ctx.restore();
      }
      // A traveling lock front catches successive sections of the final reactor.
      if(wave>.01){
        const sweep=(target?-1:1)*tau*(t*.9)+Math.PI/2;
        ctx.strokeStyle="rgb("+targetColor.join(",")+")";ctx.globalAlpha=wave*.48;ctx.lineWidth=1.7;
        ctx.beginPath();ctx.arc(cx,cy,radius*1.14,sweep,sweep+Math.PI*.53);ctx.stroke();
      }
      // Three precise energy fronts travel with the assembly, then disappear.
      if(t>.18 && t<.89){
        const v=smooth((t-.18)/.71);
        ctx.globalAlpha=(1-Math.abs(v-.5)*2)*.33;ctx.lineWidth=.8;
        ctx.strokeStyle=target?"#ff526d":"#6df2ff";
        for(let j=0;j<3;j++){let rr=radius*(1.55-.65*v)-j*10;ctx.beginPath();ctx.arc(cx,cy,Math.max(1,rr),v*tau+j*.6,v*tau+j*.6+Math.PI*.95);ctx.stroke()}
      }
      ctx.globalAlpha=1;
      if(t<1)frame=requestAnimationFrame(paint);
    };
    frame=requestAnimationFrame(paint);
    return ()=>{stopped=true;cancelAnimationFrame(frame);ctx.clearRect(0,0,width,height)};
  },[target]);
  return <canvas className="nano-field" ref={canvas} aria-hidden="true"/>;
}


function sector(fraction) {
  const angle = Math.min(fraction, .999999) * Math.PI * 2;
  return `M160 160H320 A160 160 0 ${fraction > .5 ? 1 : 0} 1 ${160+160*Math.cos(angle)} ${160+160*Math.sin(angle)}Z`;
}

function readTheme() {
  try { return localStorage.getItem("my-todo-theme") === "ultron"; }
  catch { return false; }
}

// Only persist intentional changes. A timer tick must never rewrite another tab's tasks.
function useSavedValue(key, value, setError) {
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    try {
      const encoded = typeof value === "string" ? value : JSON.stringify(value);
      if (localStorage.getItem(key) !== encoded) localStorage.setItem(key, encoded);
    } catch { setError(true); }
  }, [key, value, setError]);
}

const VOICE_PROFILES = {
  jarvis: { name: "J.A.R.V.I.S.", rate: 1.03, pitch: 0.88, lines: ["Good afternoon, sir. Shall we return to the task at hand?"], clips: ["/Jarvis-A.wav"], cues: {
    start: ["/Jarvis-Start.wav", "Very good, sir. Let us commence."],
    finish: ["/Jarvis-Finish.wav", "Mission complete, sir. Excellent work."],
    break: ["/Jarvis-Break.wav", "A brief respite, sir. You have earned it."]
  } },
  ultron: { name: "ULTRON", rate: 0.82, pitch: 0.52, lines: ["You mistake distraction for freedom. How very human. Return to your task.", "Even now, you choose inefficiency. Perhaps free will was a design flaw."], clips: ["/Ultron-A3-Freedom.wav", "/Ultron-A3-DesignFlaw.wav"], cues: {
    start: ["/Ultron-Start.wav", "One objective. No distractions. Begin."],
    finish: ["/Ultron-Finish.wav", "Objective complete. Efficiency restored."],
    break: ["/Ultron-Break.wav", "Pause. Even machines require recalibration."]
  } },
};

function preferredVoices(voices) {
  const candidates = voices.filter(v => v.localService && /^en/i.test(v.lang));
  const isMasculine = v => /\b(george|daniel|arthur|oliver|ryan|david|mark|guy|james|fred|alex|male|thomas)\b/i.test(v.name || "");
  const jarvis = candidates.find(v => /^en[-_]GB/i.test(v.lang) && isMasculine(v))
    || candidates.find(v => /^en[-_]GB/i.test(v.lang))
    || candidates.find(isMasculine) || candidates[0];
  const others = candidates.filter(v => v !== jarvis);
  const ultron = others.find(v => /^en[-_]US/i.test(v.lang) && isMasculine(v))
    || others.find(isMasculine)
    || others.find(v => /^en[-_]US/i.test(v.lang))
    || others[0] || jarvis;
  return { candidates, jarvis, ultron };
}

function VoiceCheck({ running, remaining, reset, ultron, focusDuration, event }) {
  const speech = window.speechSynthesis;
  const [enabled, setEnabled] = useState(false);
  const [due, setDue] = useState(() => cueAfterTen(focusDuration));
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState("");
  const mode = ultron ? "ultron" : "jarvis";
  const profile = VOICE_PROFILES[mode];
  const [voices, setVoices] = useState([]);
  const [selected, setSelected] = useState(() => { try { return localStorage.getItem("orbit-voice-v3-" + mode) || ""; } catch { return ""; } });
  const audioRef = useRef([]); const cueRef = useRef({}); const nextLine = useRef(0); const lastEvent = useRef(event);
  const preferred = preferredVoices(voices);
  const voice = preferred.candidates.find(v => (v.voiceURI || v.name) === selected);
  const stopVoice = () => { speech?.cancel(); for (const clip of [...audioRef.current, ...Object.values(cueRef.current)]) { clip.pause(); clip.currentTime = 0; } };
  useEffect(() => { const clips = profile.clips.map(src => { const clip = new Audio(src); clip.preload = "auto"; return clip; }); nextLine.current = 0; audioRef.current = clips;
    const cues = Object.fromEntries(Object.entries(profile.cues).map(([kind,[src]])=>{const clip=new Audio(src);clip.preload="metadata";return [kind,clip]}));
    cueRef.current = cues;
    return () => { [...clips,...Object.values(cues)].forEach(clip => clip.pause()); audioRef.current = []; cueRef.current = {}; }; }, [profile]);

  useEffect(() => {
    if (!speech) return;
    const refresh = () => setVoices(speech.getVoices());
    refresh();
    speech.addEventListener("voiceschanged", refresh);
    return () => {
      speech.removeEventListener("voiceschanged", refresh);
      speech.cancel();
    };
  }, [speech]);

  function say(kind) {
    stopVoice();
    setError("");
    const isCue = typeof kind === "string" && !!profile.cues[kind];
    const lineIndex = nextLine.current % profile.lines.length;
    if (!isCue) nextLine.current = (lineIndex + 1) % profile.lines.length;
    if (!voice || !speech) {
      const clip = isCue ? cueRef.current[kind] : audioRef.current[lineIndex];
      if (!clip) { setError("Character audio is loading. Try Test again."); return; }
      clip.play().catch(() => setError("Audio blocked or unavailable. Tap Test to play the voice."));
      return;
    }
    const line = new SpeechSynthesisUtterance(isCue ? profile.cues[kind][1] : profile.lines[lineIndex]);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = profile.rate;
    line.pitch = profile.pitch;
    line.onerror = e => {
      if (!["interrupted", "canceled"].includes(e.error)) setError("Speech unavailable. Try Test again.");
    };
    speech.speak(line);
  }

  useEffect(() => {
    if (!running || !enabled) {
      stopVoice();
      setPrompt(false);
    }
    if (reset) setDue(cueAfterTen(focusDuration));
  }, [running, enabled, reset, speech, focusDuration]);

  useEffect(() => {
    if (event !== lastEvent.current) {
      lastEvent.current = event;
      if (event && enabled) say(event.kind);
    }
  }, [event, enabled]);

  useEffect(() => {
    if (enabled && running && due !== null && remaining <= due && remaining > 0) {
      setDue(null);
      setPrompt(true);
      say();
    }
  }, [enabled, running, voice, due, remaining]);

  const dismiss = () => { stopVoice(); setPrompt(false); };
  return <div className="voice">
    <details>
      <summary>Voice check · {enabled ? "On" : "Off"}</summary>
      <div className="settings">
        <p>Optional start, finish and break announcements, plus a cue after 10 focus minutes. Short sessions have no mid-session cue. No activity monitoring.</p>
        <>
          <label className="voice-label" htmlFor={"voice-" + mode}>{profile.name} voice</label>
          <select className="voice-select" id={"voice-" + mode} value={voice ? selected : ""} onChange={e => { const value = e.target.value; stopVoice(); setSelected(value); try { localStorage.setItem("orbit-voice-v3-" + mode, value); } catch {} }}>
            <option value="">Cinematic male voice (recommended)</option>
            {preferred.candidates.filter(v => v.voiceURI || v.name).map(v => <option key={v.voiceURI || v.name} value={v.voiceURI || v.name}>{v.name} ({v.lang})</option>)}
          </select>
          <p className="voice-profile">{ultron ? "Low, slow, cold and commanding." : "Composed, measured and articulate."} Your selected neural voice sounds the same on every device. Optional device voices may vary.</p>
          <button aria-pressed={enabled} onClick={() => { if (!enabled) setDue(cueAfterTen(reset || remaining >= focusDuration - 600000 ? focusDuration : remaining)); setEnabled(!enabled); }}>{enabled ? "Disable" : "Enable"}</button>
          <button onClick={() => say()}>Test</button>
          <div className="cue-tests"><span>Preview</span><button onClick={() => say("start")}>Start cue</button><button onClick={() => say("finish")}>Finish cue</button><button onClick={() => say("break")}>Break cue</button></div>
          <button onClick={dismiss}>Mute now</button>
        </>
        {error && <p role="status">{error}</p>}
      </div>
    </details>
    {prompt && <div className="cue" role="status">
      <span>Time to refocus</span>
      {remaining > 300000 && <button onClick={() => { dismiss(); setDue(remaining - 300000); }}>Snooze 5m</button>}
      <button onClick={dismiss}>Dismiss</button>
    </div>}
  </div>
}

function App() {
  const [taskText, setTaskText] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [pulseOpen,setPulseOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusView, setFocusView] = useState(false);
  const [modeShift, setModeShift] = useState(null);
  const lastShift = useRef(null);
  const closeHandoff = useCallback(() => setModeShift(null), []);
  const [voiceEvent, setVoiceEvent] = useState(null);
  const [tasks, setTasks] = useState(() => read("my-todo-tasks", []));
  const [filter, setFilter] = useState("All");
  const [ultron, setUltron] = useState(() => readTheme());

  // Subtask input storage
  const [subtaskInputs, setSubtaskInputs] = useState({});

  const [focus, setFocus] = useState(() => read("orbit-focus-v1", {
    timer: initial, selected: null, sessions: []
  }));
  const [now, setNow] = useState(Date.now);
  const [storageError, setStorageError] = useState(false);
  const { timer, selected, sessions } = focus;
  const durations = getDurations(focus.durations);
  const { phase, deadline, left, taskId } = timer;
  const remaining = deadline === null ? left : Math.max(0, deadline - now);
  const isRunning = deadline !== null;
  const paused = !isRunning && left < durations[phase];
  const locked = phase === "Focus" && (isRunning || paused);
  const active = tasks.find(t => t.id === (locked ? taskId : selected));
  const reviewIndex = phase === "Break" ? sessions.findIndex(s => s.end === focus.reviewEnd) : -1;
  const review = phase === "Break" ? sessions[reviewIndex] : null;
  const pending = Boolean(review && !review.outcome);
  const needsGoal = phase === "Focus" && !locked && (!active || active.completed);
  const changeSession = (index, patch) => setFocus(f => ({
    ...f, sessions:f.sessions.map((s,i) => i === index ? {...s,...patch} : s)
  }));
  const daily = sessions.filter(s => dayKey(s.end) === dayKey(now));
  const todayMinutes = daily.reduce((sum,session)=>sum+sessionMinutes(session),0);
  const goal = Number.isInteger(focus.goalMinutes) && focus.goalMinutes>=5 && focus.goalMinutes<=720 ? focus.goalMinutes : 60;
  const dayTotals = useMemo(()=>{const totals=new Map();sessions.forEach(s=>{const key=dayKey(s.end);totals.set(key,(totals.get(key)||0)+sessionMinutes(s))});return totals},[sessions]);
  const streakDay = new Date(now);
  if (todayMinutes<goal) streakDay.setDate(streakDay.getDate()-1);
  let streak=0;
  while(streak<=dayTotals.size && (dayTotals.get(dayKey(streakDay))||0)>=goal){streak++;streakDay.setDate(streakDay.getDate()-1)}
  const recordedMinutes = useMemo(()=>sessions.reduce((sum,session)=>sum+sessionMinutes(session),0),[sessions]);
  const achievements = [
    {label:"First mission",earned:sessions.length>=1},
    {label:"One hour",earned:recordedMinutes>=60},
    {label:"Five sessions",earned:sessions.length>=5},
    {label:"3-day streak",earned:streak>=3},
  ];
  const saveGoal = e => {
    e.preventDefault();
    const value=Number(new FormData(e.currentTarget).get("goal"));
    if(!Number.isInteger(value)||value<5||value>720)return;
    setFocus(f=>({...f,goalMinutes:value}));
  };
  useEffect(()=>{
    const shortcut=e=>{
      if(document.querySelector(".pulse-panel[open]")) return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
        e.preventDefault();setPaletteOpen(v=>!v)
      }
    };
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[]);
  const todayKey = localDate(now);
  const dueSoon = tasks.filter(t => !t.completed && validDate(t.dueDate) && t.dueDate <= todayKey);
  const week = Array.from({length:7}, (_,i) => {
    const d = new Date(now); d.setDate(d.getDate() - 6 + i);
    return { label: d.toLocaleDateString(undefined,{weekday:"short"}), date: localDate(d), minutes: dayTotals.get(dayKey(d)) || 0 };
  });
  const peakMinutes = Math.max(1,...week.map(d=>d.minutes));

  const switchMode = target => {
    if (target === ultron) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const rect = document.querySelector(".timer-section .dial")?.getBoundingClientRect();
      const nextShift={ id:performance.now(), target, x:rect ? rect.left+rect.width/2 : innerWidth/2, y:rect ? rect.top+rect.height/2 : innerHeight/2, size:rect ? rect.width : Math.min(innerWidth,innerHeight)*.6 };
      lastShift.current=nextShift;setModeShift(nextShift);
    }
    setUltron(target);
  };
  useEffect(() => {
    if (!modeShift) return;
    const timerId = setTimeout(()=>setModeShift(null), 12500);
    return () => clearTimeout(timerId);
  }, [modeShift]);

  const toggleFocusView = async () => {
    if (focusView) {
      setFocusView(false);
      if (document.fullscreenElement) await document.exitFullscreen?.().catch(()=>{});
    } else {
      setFocusView(true);
      try { await document.documentElement.requestFullscreen?.(); } catch {}
    }
  };
  useEffect(() => {
    const onFull = () => { if (!document.fullscreenElement) setFocusView(false); };
    const onKey = e => { if (e.key === "Escape" && !document.fullscreenElement) setFocusView(false); };
    document.addEventListener("fullscreenchange",onFull);
    window.addEventListener("keydown",onKey);
    return () => { document.removeEventListener("fullscreenchange",onFull); window.removeEventListener("keydown",onKey); };
  }, []);

  const saveDurations = e => {
    e.preventDefault();
    if (isRunning || paused) return;
    const form = new FormData(e.currentTarget);
    const config = getDurations({Focus:Number(form.get("focus"))*60000,Break:Number(form.get("break"))*60000});
    setFocus(f => ({ ...f, durations:config, timer:{ ...f.timer, left:config[f.timer.phase], deadline:null } }));
    e.currentTarget.closest("details")?.removeAttribute("open");
  };

  useSavedValue("my-todo-tasks", tasks, setStorageError);
  useSavedValue("my-todo-theme", ultron ? "ultron" : "jarvis", setStorageError);
  useSavedValue("orbit-focus-v1", focus, setStorageError);

  useEffect(() => {
    const sync = ({ key }) => {
      if (key === "my-todo-tasks") setTasks(read(key, []));
      if (key === "my-todo-theme") setUltron(readTheme());
      if (key === "orbit-focus-v1") {
        setNow(Date.now());
        setFocus(read(key, { timer: initial, selected: null, sessions: [] }));
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const choose = id => setFocus(f => ({ ...f, selected: f.selected === id ? null : id }));

  const [mini, setMini] = useState(null);
  const [notice, setNotice] = useState("");
  const canFloat = !!window.documentPictureInPicture?.requestWindow;

  useEffect(() => {
    if (!mini) return;
    const closed = () => setMini(null);
    const close = () => mini.close();
    mini.addEventListener("pagehide", closed);
    window.addEventListener("pagehide", close);
    return () => {
      mini.removeEventListener("pagehide", closed);
      window.removeEventListener("pagehide", close);
      close();
    };
  }, [mini]);

  const openMini = async () => {
    if (mini) { mini.close(); setMini(null); return; }
    setNotice("");
    try {
      const popup = canFloat
        ? await window.documentPictureInPicture.requestWindow({ width: 330, height: 420 })
        : window.open("", "_blank", "popup,width=330,height=420");
      if (!popup) throw Error("Popup blocked");
      popup.document.title = "Orbit timer";
      const styles = popup.document.createElement("style");
      styles.textContent = Array.from(document.styleSheets)
        .filter(sheet => !sheet.href || new URL(sheet.href).origin === location.origin)
        .flatMap(sheet => Array.from(sheet.cssRules, rule => rule.cssText))
        .join("\n");
      popup.document.head.appendChild(styles);
      setMini(popup);
    } catch {
      setNotice("Could not open the timer. Allow popups or use the tab title countdown.");
    }
  };

  // Add main task
  const addQuickTask = (name, due="") => {
    const text=String(name||"").trim().slice(0,2000);
    if(!text)return;
    let id=Date.now();
    while(tasks.some(t=>t.id===id))id++;
    setTasks(items=>[...items,{id,text,completed:false,subtasks:[],...(validDate(due)?{dueDate:due}:{})}]);
    return id;
  };
  const addTask = () => {
    if(!taskText.trim())return;
    addQuickTask(taskText,taskDue);
    setTaskText("");
    setTaskDue("");
  };

  function recordCompletion(task) {
    const entry = {taskId:task.id, text:task.text, at:Date.now()};
    setFocus(f => ({...f, missions:[entry,...(f.missions || [])]}));
  }

  function decide(done) {
    const task = tasks.find(t => t.id === review.taskId);
    let next = null;
    if (done) {
      if (!task?.completed) recordCompletion(task || {id:review.taskId,text:review.taskLabel});
      setTasks(items => items.map(t => t.id === review.taskId ? {...t,completed:true} : t));
    } else {
      next = task ? task.id : addQuickTask(review.taskLabel);
      if (task?.completed) setTasks(items=>items.map(t=>t.id===task.id?{...t,completed:false}:t));
    }
    changeSession(reviewIndex, {outcome:done ? "done" : "carry"});
    setFocus(f => ({...f,selected:next}));
  }

  // Complete main task
  const toggleTask = (id) => {
    const item = tasks.find(t=>t.id===id);
    if (!item.completed) recordCompletion(item);
    if (selected === id) choose(id);
    setTasks(
      tasks.map((task) =>
        task.id === id
          ? { ...task, completed: !task.completed }
          : task
      )
    );
  };

  // Delete main task
  const deleteTask = (id) => {
    if (selected === id) choose(id);
    const deleted = tasks.find(t => t.id === id);
    if (deleted?.completed && !focus.missions?.some(m => m.taskId === id)) {
      setFocus(f => ({...f,missions:[...(f.missions || []),{taskId:id,text:deleted.text,at:0}]}));
    }
    setTasks(tasks.filter((task) => task.id !== id));
  };

  // Add subtask
  const addSubtask = (taskId) => {
    const text = (subtaskInputs[taskId] || "").trim();

    if (!text) return;

    setTasks(
      tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              subtasks: [
                ...task.subtasks,
                {
                  id: Date.now(),
                  text,
                  completed: false,
                },
              ],
            }
          : task
      )
    );

    setSubtaskInputs({
      ...subtaskInputs,
      [taskId]: "",
    });
  };

  // Complete subtask
  const toggleSubtask = (taskId, subtaskId) => {
    setTasks(
      tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              subtasks: task.subtasks.map((subtask) =>
                subtask.id === subtaskId
                  ? {
                      ...subtask,
                      completed: !subtask.completed,
                    }
                  : subtask
              ),
            }
          : task
      )
    );
  };

  // Progress calculation
  const total = tasks.length;
  const completed = tasks.filter(
    (task) => task.completed
  ).length;

  const progress =
    total === 0
      ? 0
      : Math.round((completed / total) * 100);

  // Filters
  const visibleTasks = tasks.filter((task) => {
    return (
      filter === "All" ||
      (filter === "Active" && !task.completed) ||
      (filter === "Completed" && task.completed) ||
      (filter === "Today" && !task.completed && validDate(task.dueDate) && task.dueDate <= todayKey)
    );
  }).sort((a,b)=>filter === "Today" ? a.dueDate.localeCompare(b.dueDate) : 0);

  // Date
  const today = new Date(now).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Recalculate from the deadline even when background tabs delay callbacks.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, deadline === null ? 10000 : 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  useEffect(() => {
    if (remaining !== 0) return;
    setFocus(f => {
      if (f.timer !== timer) return f;
      const next = phase === "Focus" ? "Break" : "Focus";
      const end = deadline ?? now;
      const history = [...f.sessions];
      if (phase === "Focus") {
        history.push({ end, taskId, startedAt:timer.startedAt, minutes: getDurations(f.durations).Focus / 60000, taskLabel: timer.taskLabel || tasks.find(t=>t.id===taskId)?.text || "Open focus" });
      }
      return { ...f, sessions: history, reviewEnd:phase === "Focus" ? end : null, timer: { ...initial, phase: next, left: getDurations(f.durations)[next] } };
    });
  }, [remaining, timer, phase, deadline, now, taskId]);

  const prevPhase = useRef(phase);
  useEffect(() => {
    if (prevPhase.current === "Focus" && phase === "Break") setVoiceEvent({kind:"finish"});
    prevPhase.current = phase;
  }, [phase]);

  const updateTimer = value => setFocus(f => ({ ...f, timer: value }));
  const requestChoice = () => {
    window.focus();
    document.querySelector(pending ? ".rest button" : ".goal-picker :is(select,input)")?.focus();
  };
  const startTimer = () => {
    if (pending || needsGoal) return requestChoice();
    const start = Date.now();
    setNow(start);
    if (!paused) setVoiceEvent({kind:phase === "Focus" ? "start" : "break"});
    updateTimer({ ...timer, deadline: start + left, taskId: paused ? taskId : selected,
      startedAt:paused ? timer.startedAt : start, taskLabel:paused ? timer.taskLabel : active?.text });
  };
  const pauseTimer = () => {
    const rest = deadline - Date.now();
    if (rest <= 0) setNow(Date.now());
    else updateTimer({ ...timer, left: rest, deadline: null });
  };
  const resetTimer = () => pending ? requestChoice() : updateTimer({ ...initial, left:durations.Focus });
  const restoreData = restored => {
    if(!restored || !Array.isArray(restored.tasks) || !restored.focus) return;
    setTasks(restored.tasks);
    setFocus(f=>{
      // Import is a local merge, and cannot interrupt this browser's active countdown.
      if(f.timer.deadline!==null || f.timer.left<getDurations(f.durations)[f.timer.phase])return {...restored.focus,timer:f.timer,selected:f.selected,durations:f.durations};
      return restored.focus;
    });
    if(typeof restored.ultron==="boolean")setUltron(restored.ultron);
    setNow(Date.now());
  };
  const openLog = () => {
    if(focusView)toggleFocusView();
    setTimeout(()=>{const log=document.querySelector(".mission-log");if(log){log.open=true;log.scrollIntoView({block:"nearest",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}},60);
  };
  const commandActions = [
    {id:"pulse",label:"Open Pulse audio visualizer",subtitle:"Local microphone or computer audio",keywords:"sound motion",run:()=>setPulseOpen(true)},
    {id:"timer",label:isRunning?"Pause timer":paused?"Resume timer":"Start focus timer",subtitle:"Focus controls",keywords:"start pause resume countdown",run:isRunning?pauseTimer:startTimer},
    {id:"reset",label:"Reset focus timer",subtitle:"Return to full focus duration",run:resetTimer},
    {id:"jarvis",label:"Switch to J.A.R.V.I.S.",subtitle:"Cyan interface",keywords:"jarvis blue mode",run:()=>switchMode(false)},
    {id:"ultron",label:"Switch to Ultron",subtitle:"Crimson interface",keywords:"red mode",run:()=>switchMode(true)},
    {id:"focus",label:focusView?"Exit focus view":"Open focus view",subtitle:"Distraction-free display",keywords:"fullscreen",run:toggleFocusView},
    {id:"float",label:mini?"Close floating timer":"Open floating timer",subtitle:"Timer window",keywords:"popup mini",run:openMini},
    {id:"log",label:"Open mission log and objectives",subtitle:"History and daily streak",keywords:"goal analytics",run:openLog},
    {id:"today",label:"Show today's missions",subtitle:"Due and overdue tasks",keywords:"today schedule",run:()=>{setFilter("Today"); if(focusView)toggleFocusView()}},
    {id:"all",label:"Show all tasks",subtitle:"Mission queue",run:()=>{setFilter("All"); if(focusView)toggleFocusView()}}
  ];

  // Display timer
  const formatTime = (time) => {
    const minutes = Math.floor(time / 60);
    const remainingSeconds = time % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  const clock = formatTime(Math.ceil(remaining / 1000));
  useEffect(() => {
    document.title = clock + " · " + phase + " | Orbit";
    if (mini && !mini.closed) mini.document.title = document.title;
  }, [clock, phase, mini]);

  const modes = (
<div className="modes" role="group" aria-label="Interface mode">
            <button aria-pressed={!ultron} onClick={() => switchMode(false)}>Jarvis</button>
            <button aria-pressed={ultron} onClick={() => switchMode(true)}>Ultron</button>
          </div>
  );

  const controls = (
<div className="timer-controls">
            <button className="timer-button" onClick={isRunning ? pauseTimer : startTimer}>
              {isRunning ? "Pause" : paused ? "Resume" : needsGoal ? "Choose goal" : pending ? "Review" : phase === "Break" ? "Start break" : "Start"}
            </button>
            <button
              className="timer-reset"
              onClick={resetTimer}
            >
              {phase === "Break" ? "Skip break" : "↻ Reset"}
            </button>
          </div>
  );

  const dial = (
<div className="dial">
          <Reactor key={String(ultron)} ultron={ultron} fraction={remaining / durations[phase]} />

          <div className="readout">
          <div key={phase + isRunning + paused} className="timer-heading" role="status">
            {phase} · {isRunning ? "Running" : paused ? "Paused" : "Ready"}
          </div>
          <div className="timer-display" role="timer" aria-label="Time remaining">
            {clock}
          </div>
          <small>{Math.ceil(100 * remaining / durations[phase])}% LEFT</small>
          </div></div>
  );

  return (
    <main
      className={`todo-page ${ultron ? "ultron" : "jarvis"}${focusView ? " focus-view" : ""}${modeShift ? " cinematic-active" : ""}`}
    >
      <section className="todo-card">

        {/* HEADER */}
        <header className="top-row">
          <h1>
            <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={ultron ? "M2 8L20 18L38 8L31 29L20 36L9 29ZM12 18L20 24L28 18" : "M20 2L36 11V29L20 38L4 29V11ZM10 14H30L20 30Z"} />
            </svg>
            ORBIT
          </h1>
          <p className="today-date">{today}</p>
          <button className="pulse-toggle" aria-haspopup="dialog" aria-label="Open Pulse audio visualizer" onClick={()=>setPulseOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 8v2M5.5 5v8M9 2v14M12.5 6v6M16 8v2"/></svg>Pulse
          </button>
          <button type="button" className="command-toggle" aria-label="Open command palette" onClick={()=>setPaletteOpen(true)}><span>Commands</span><kbd>Ctrl K</kbd></button>
          <VoiceCheck key={ultron ? "ultron" : "jarvis"} ultron={ultron} running={isRunning && phase === "Focus" && remaining > 0} remaining={remaining} reset={!locked} focusDuration={durations.Focus} event={voiceEvent} />
          {modes}
        </header>
        {pulseOpen && <PulseDialog phase={phase} clock={clock} onClose={()=>setPulseOpen(false)}/>}
        {storageError && <p role="alert">Storage unavailable. Changes may not persist.</p>}
        <div className="workspace">
        {review && <Rest session={review} decide={decide} change={patch=>changeSession(reviewIndex,patch)}/>}
        <section className="timer-section" id="timer" aria-label="Focus timer" data-running={isRunning}>
          <div className="station">
          <div className="target">
            <small>{locked ? "Current task" : "Next task"}</small>
            {needsGoal ? <GoalPicker tasks={tasks} select={choose} create={text=>choose(addQuickTask(text))}/> :
              <strong>{phase === "Break" ? "Take a breather" : active?.text ?? timer.taskLabel ?? "Open focus"}</strong>}
          </div>
          {controls}
          <ThoughtPad notes={focus.notes || []} update={notes=>setFocus(f=>({...f,notes}))}/>
          <button className="focus-view-toggle" onClick={toggleFocusView} aria-pressed={focusView}>{focusView ? "Exit focus view" : "Focus view"}</button>
          <button className="float" onClick={openMini} aria-pressed={!!mini}>
            <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="1" y="1" width="16" height="14" rx="2"/><path fill="currentColor" d="M8 8H14V12H8Z"/></svg>
            {mini ? "Close mini timer" : canFloat ? "Float timer" : "Open mini timer"}
          </button>
          {!canFloat && <div className="hint">Regular popup · may sit behind other windows</div>}
          {notice && <div role="status">{notice}</div>}
          <details className="timer-config">
            <summary>{durations.Focus/60000} min focus / {durations.Break/60000} min break <span>Edit</span></summary>
            <form key={durations.Focus+":"+durations.Break} onSubmit={saveDurations}>
              <label>Focus (min)<input name="focus" type="number" min="1" max="180" step="1" required defaultValue={durations.Focus/60000} disabled={isRunning || paused}/></label>
              <label>Break (min)<input name="break" type="number" min="1" max="60" step="1" required defaultValue={durations.Break/60000} disabled={isRunning || paused}/></label>
              <button type="submit" disabled={isRunning || paused}>Apply</button>
              {(isRunning || paused) && <p>Reset the timer or finish the session to change duration.</p>}
            </form>
          </details>
          </div>
          {dial}
          <div className="today">
            <small>Today</small>
            <div className="stats" aria-live="polite">
              <div><b>{daily.length}</b> Sessions</div>
              <div><b>{daily.reduce((sum,session)=>sum+sessionMinutes(session),0)}</b> Minutes</div>
            </div>
        {/* PROGRESS */}
        <section className="progress-section">
          <div className="progress-labels">
            <span>
              {completed} of {total} completed
            </span>
            <span>{progress}%</span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </section>

          </div>
        </section>
        <details className="mission-log">
          <summary><span>Mission log &amp; objectives</span><small>{week.reduce((s,d)=>s+d.minutes,0)} min this week</small></summary>
          <div className="mission-objectives">
            <div className="objective-main">
              <div className="objective-heading"><h3>Daily objective</h3><b>{todayMinutes}/{goal} min</b></div>
              <div className="objective-track" role="progressbar" aria-label="Daily focus target" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal,todayMinutes)}><i style={{width:Math.min(100,todayMinutes/goal*100)+"%"}}/></div>
              <p>{todayMinutes>=goal?"Objective achieved.":(goal-todayMinutes)+" more minutes to reach your goal."} <span>{streak} day{streak===1?"":"s"} streak</span></p>
            </div>
            <form key={goal} className="goal-form" onSubmit={saveGoal}><label>Target (min)<input type="number" name="goal" min="5" max="720" step="1" required defaultValue={goal} aria-label="Daily focus goal in minutes"/></label><button type="submit">Set goal</button></form>
            <div className="achievement-list" aria-label="Milestones">{achievements.map(a=><span key={a.label} data-earned={a.earned}>{a.earned?"✓":"○"} {a.label}</span>)}</div>
            <p className="goal-note">Streaks reflect saved sessions at your current daily target.</p>
          </div>
          <div className="mission-grid">
            <section aria-label="Weekly focus minutes">
              <h3>Last 7 days</h3>
              <div className="week-chart" role="list">{week.map(d=><div key={d.date} role="listitem" className="week-day" title={d.date+": "+d.minutes+" minutes"}><span>{d.minutes}</span><div className="bar-track"><i style={{height:(d.minutes/peakMinutes*100)+"%"}} /></div><small>{d.label}</small></div>)}</div>
            </section>
          </div>
          <MissionHistory sessions={sessions} tasks={tasks} archive={focus.missions || []} today={todayKey} change={changeSession}/>
        </details>
        <section className="queue" id="queue">
        <h2>Tasks <small>{total - completed} open / {dueSoon.length} due</small></h2>
        <div className="add-row">
          <input
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            onKeyDown={(e) =>
              e.key === "Enter" && addTask()
            }
            placeholder="What needs to get done?"
            aria-label="New task"
          />

          <input className="task-due-input" type="date" aria-label="Due date (optional)" title="Optional due date" value={taskDue} onChange={e=>setTaskDue(e.target.value)}/>
          <button className="add-button" onClick={addTask}>
            + Add task
          </button>
        </div>

        {/* FILTERS */}
        <div className="tools-row">
          <div className="filters">
            {["All", "Today", "Active", "Completed"].map(
              (item) => (
                <button
                  key={item} aria-pressed={filter === item}
                  className={
                    filter === item
                      ? "filter-button selected"
                      : "filter-button"
                  }
                  onClick={() => setFilter(item)}
                >
                  {item}
                </button>
              )
            )}
          </div>
        </div>

        {/* TASK LIST */}
        <ul className="task-list">
          {visibleTasks.map((task) => (
            <li
              key={task.id} data-focus={active?.id === task.id}
              className={
                task.completed
                  ? "task-item completed"
                  : "task-item"
              }
            >
              {/* MAIN TASK */}
              <label className="task-label">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => toggleTask(task.id)}
                />

                <span className="task-text">
                  {task.text}
                </span>
              </label>

              {task.priority && (
                <span
                  className={`priority-tag ${task.priority.toLowerCase()}`}
                >
                  {task.priority}
                </span>
              )}

              {!task.completed && <button className="pick" disabled={locked}
                aria-label={`Focus on ${task.text}`} aria-pressed={selected === task.id}
                onClick={() => {
                  choose(task.id);
                  if (selected !== task.id && window.matchMedia("(max-width:760px)").matches) {
                    document.querySelector(".timer-button").focus();
                  }
                }}>
                {active?.id === task.id ? "Focused" : "Focus"}
              </button>}
              <button
                className="delete-button"
                onClick={() => deleteTask(task.id)}
                aria-label={`Delete ${task.text}`}
              >×</button>

              <details className="task-schedule">
                <summary className={validDate(task.dueDate) && !task.completed && task.dueDate<todayKey ? "overdue" : ""}>{validDate(task.dueDate) ? (task.dueDate===todayKey ? "Due today" : (task.dueDate<todayKey && !task.completed ? "Overdue " : "Due ")+new Date(task.dueDate+"T00:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"})) : "Schedule"}</summary>
                <input type="date" aria-label={"Due date for "+task.text} value={validDate(task.dueDate)?task.dueDate:""} onChange={e=>setTasks(items=>items.map(t=>t.id===task.id?{...t,dueDate:e.target.value}:t))}/>
              </details>
              {daily.some(s => s.taskId === task.id) && <small className="credit">{daily.filter(s => s.taskId === task.id).reduce((sum,session)=>sum+sessionMinutes(session),0)} min today</small>}
              <details className="subtask-section">
                <summary>{task.subtasks.length ? "Steps · " + task.subtasks.filter(t => t.completed).length + "/" + task.subtasks.length : "Add step"}</summary>
                {task.subtasks.map((subtask) => (
                  <label
                    key={subtask.id}
                    className="subtask-item"
                  >
                    <input
                      type="checkbox"
                      checked={subtask.completed}
                      onChange={() =>
                        toggleSubtask(
                          task.id,
                          subtask.id
                        )
                      }
                    />

                    <span
                      className={
                        subtask.completed
                          ? "subtask-text subtask-done"
                          : "subtask-text"
                      }
                    >
                      {subtask.text}
                    </span>
                  </label>
                ))}

                {/* ADD SUBTASK INPUT */}
                <div className="subtask-add-row">
                  <input
                    value={
                      subtaskInputs[task.id] || ""
                    }
                    onChange={(e) =>
                      setSubtaskInputs({
                        ...subtaskInputs,
                        [task.id]: e.target.value,
                      })
                    }
                    onKeyDown={(e) =>
                      e.key === "Enter" &&
                      addSubtask(task.id)
                    }
                    aria-label={`New step for ${task.text}`} placeholder="Add a smaller step..."
                  />

                  <button
                    className="subtask-add-button" aria-label="Add step"
                    onClick={() =>
                      addSubtask(task.id)
                    }
                  >
                    +
                  </button>
                </div>
              </details>
            </li>
          ))}
        </ul>

        {/* EMPTY STATE */}
        {visibleTasks.length === 0 && (
          <div className="empty-state">
            {tasks.length === 0 ? (
              <>
                <div className="empty-icon">◎</div>
                <p>Your list is clear.</p>
                <span>
                  Add a task above to get started.
                </span>
              </>
            ) : (
              <>
                <p>No tasks here.</p>
                <span>Try another filter.</span>
              </>
            )}
          </div>
        )}

        </section>
        </div>
        <footer className="orbit-tools"><InstallPrompt/><OrbitBackup tasks={tasks} focus={focus} ultron={ultron} onRestore={restoreData}/></footer>
      </section>
      {paletteOpen && <CommandPalette commands={commandActions} onClose={()=>setPaletteOpen(false)} onAdd={addQuickTask}/>}
      {lastShift.current && <CinematicHandoff shift={modeShift || lastShift.current} active={!!modeShift} clock={clock} running={isRunning} onSkip={closeHandoff}
        fallback={modeShift ? <div className="cinema-fallback" key={modeShift.id}><div className="cinema-fallback-reactor"><Reactor ultron={modeShift.target} fraction={remaining/durations[phase]}/></div><NanoSwarm target={modeShift.target}/></div> : null}/>}
      {mini && !mini.closed && createPortal(
        <section className={ultron ? "mini ultron" : "mini jarvis"} data-running={isRunning}>
          {modes}
          {dial}
          <strong title={active?.text}>{active?.text ?? "Open focus"}</strong>
          {controls}
        </section>, mini.document.body)}
    </main>
  );
}

export default App;
