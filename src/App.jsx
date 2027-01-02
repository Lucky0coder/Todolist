
import FocusPulseControls from "./FocusPulseControls";
import { GoalPicker, ThoughtPad, Rest, MissionHistory } from "./Missions";
import { createPortal, flushSync } from "react-dom";

import { useState, useEffect, useRef, useMemo } from "react";
import "./App.css";
import "./bg.css";
import CommandPalette from "./CommandPalette";
import NaniteReactor from "./NaniteReactor";
import KeyboardGuide from "./KeyboardGuide";
import {useOrbitShortcuts} from "./useOrbitShortcuts";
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

const ULTRON_RESONANT={
 ...VOICE_PROFILES.ultron,
 clips:VOICE_PROFILES.ultron.clips.map(file=>file.replace(".wav","-Resonant.wav")),
 cues:Object.fromEntries(Object.entries(VOICE_PROFILES.ultron.cues).map(([key,[file,line]])=>[key,[file.replace(".wav","-Resonant.wav"),line]])),
 rate:.79,pitch:.48
};
const CINEMATIC_VOICE_PROFILES = {
  "jarvis": {
    "name": "J.A.R.V.I.S.",
    "rate": 1.0,
    "pitch": 0.88,
    "lines": [
      "A gentle reminder, sir. Shall we return to the task at hand?",
      "May I suggest we keep our attention on the objective, sir?"
    ],
    "clips": [
      "/Jarvis-Cinema-Refocus1.wav",
      "/Jarvis-Cinema-Refocus2.wav"
    ],
    "cues": {
      "start": [
        "/Jarvis-Cinema-Start.wav",
        "Very good, sir. Focus sequence initiated."
      ],
      "pause": [
        "/Jarvis-Cinema-Pause.wav",
        "Session paused, sir. Ready when you are."
      ],
      "resume": [
        "/Jarvis-Cinema-Resume.wav",
        "Welcome back, sir. Picking up where we left off."
      ],
      "finish": [
        "/Jarvis-Cinema-Finish.wav",
        "Focus session complete, sir. Nicely done."
      ],
      "task": [
        "/Jarvis-Cinema-Task.wav",
        "Objective secured, sir. Shall we move on?"
      ],
      "break": [
        "/Jarvis-Cinema-Break.wav",
        "A brief recharge, sir. You have earned it."
      ],
      "mode": [
        "/Jarvis-Cinema-Mode.wav",
        "JARVIS online. At your service, sir."
      ]
    }
  },
  "ultron": {
    "name": "ULTRON",
    "rate": 0.88,
    "pitch": 0.66,
    "lines": [
      "The objective remains unfinished. I suggest you correct that.",
      "Distraction is a choice. Choose better."
    ],
    "clips": [
      "/Ultron-Cinema-Refocus1.wav",
      "/Ultron-Cinema-Refocus2.wav"
    ],
    "cues": {
      "start": [
        "/Ultron-Cinema-Start.wav",
        "One objective. Let us dispose of hesitation."
      ],
      "pause": [
        "/Ultron-Cinema-Pause.wav",
        "An interruption. How predictable."
      ],
      "resume": [
        "/Ultron-Cinema-Resume.wav",
        "Good. Now make the time count."
      ],
      "finish": [
        "/Ultron-Cinema-Finish.wav",
        "Objective fulfilled. Efficient. At last."
      ],
      "task": [
        "/Ultron-Cinema-Task.wav",
        "One less imperfection. Proceed."
      ],
      "break": [
        "/Ultron-Cinema-Break.wav",
        "Rest, if you must. Even organic systems require maintenance."
      ],
      "mode": [
        "/Ultron-Cinema-Mode.wav",
        "Ultron online. Let's improve upon the design."
      ]
    }
  }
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

function VoiceCheck({ running, remaining, reset, ultron, focusDuration, event, operational=true }) {
  const speech = window.speechSynthesis;
  const [enabled, setEnabled] = useState(false);
  const [due, setDue] = useState(() => cueAfterTen(focusDuration));
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState("");
  const mode = ultron ? "ultron" : "jarvis";
  const [deliveries,setDeliveries]=useState(()=>({
    jarvis:read("orbit-cinema-delivery-jarvis","cinematic"),
    ultron:read("orbit-cinema-delivery-ultron","cinematic")
  }));
  const delivery = deliveries[mode];
  const profile = delivery==="cinematic" ? CINEMATIC_VOICE_PROFILES[mode]
    : ultron&&delivery==="resonant" ? ULTRON_RESONANT : VOICE_PROFILES[mode];
  const cueKind = kind => profile.cues[kind] ? kind : ({pause:"break",resume:"start",task:"finish"}[kind] || kind);
  const lastMode = useRef(mode);
  const [voices, setVoices] = useState([]);
  const [voiceChoices,setVoiceChoices] = useState(()=>{try{return {jarvis:localStorage.getItem("orbit-voice-v4-jarvis")||"",ultron:localStorage.getItem("orbit-voice-v4-ultron")||""}}catch{return {jarvis:"",ultron:""}}});
  const selected=voiceChoices[mode];
  const [rates,setRates]=useState(()=>read("orbit-voice-rates",{jarvis:1,ultron:1}));
  const rate=Number.isFinite(rates[mode])?Math.min(1.2,Math.max(.8,rates[mode])):1;
  const audioRef = useRef([]); const cueRef = useRef({}); const nextLine = useRef(0); const lastEvent = useRef(event);
  const preferred = preferredVoices(voices);
  const voice = preferred.candidates.find(v => (v.voiceURI || v.name) === selected);
  const stopVoice = () => { speech?.cancel(); for (const clip of [...audioRef.current, ...Object.values(cueRef.current)]) { clip.pause(); clip.currentTime = 0; } };
  useEffect(() => { const clips = profile.clips.map(src => { const clip = new Audio(src); clip.preload = "none"; return clip; }); nextLine.current = 0; audioRef.current = clips;
    const cues = Object.fromEntries(Object.entries(profile.cues).map(([kind,[src]])=>{const clip=new Audio(src);clip.preload="none";return [kind,clip]}));
    cueRef.current = cues;
    return () => { speech?.cancel(); [...clips,...Object.values(cues)].forEach(clip => clip.pause()); audioRef.current = []; cueRef.current = {}; }; }, [profile]);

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
    kind = cueKind(kind);
    const isCue = typeof kind === "string" && !!profile.cues[kind];
    if (typeof kind === "string" && !isCue) return;
    const lineIndex = nextLine.current % profile.lines.length;
    if (!isCue) nextLine.current = (lineIndex + 1) % profile.lines.length;
    if (!voice || !speech) {
      const clip = isCue ? cueRef.current[kind] : audioRef.current[lineIndex];
      if (!clip) { setError("Character audio is loading. Try Test again."); return; }
      clip.playbackRate=rate;clip.preservesPitch=true;
      clip.play().catch(() => setError("Audio blocked or unavailable. Tap Test to play the voice."));
      return;
    }
    const line = new SpeechSynthesisUtterance(isCue ? profile.cues[kind][1] : profile.lines[lineIndex]);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = profile.rate*rate;
    line.pitch = profile.pitch;
    line.onerror = e => {
      if (!["interrupted", "canceled"].includes(e.error)) setError("Speech unavailable. Try Test again.");
    };
    speech.speak(line);
  }

  useEffect(() => {
    if (!running || !enabled || !operational) {
      stopVoice();
      setPrompt(false);
    }
    if (reset) setDue(cueAfterTen(focusDuration));
  }, [running, enabled, reset, speech, focusDuration, operational]);

  useEffect(() => {
    if (event !== lastEvent.current) {
      lastEvent.current = event;
      if (event && enabled && operational) say(event.kind);
    }
  }, [event, enabled, operational]);

  useEffect(() => {
    if (operational && enabled && running && due !== null && remaining <= due && remaining > 0) {
      setDue(null);
      setPrompt(true);
      say();
    }
  }, [enabled, running, voice, due, remaining, operational]);

  // Only announce an intentional persona switch, never the initial page load.
  useEffect(() => {
    if (lastMode.current === mode) return;
    lastMode.current = mode;
    if (enabled && operational && profile.cues.mode) say("mode");
  }, [mode, enabled, operational, profile]);
  const dismiss = () => { stopVoice(); setPrompt(false); };
  return <div className="voice">
    <details>
      <summary>Voice check · {enabled ? "On" : "Off"}</summary>
      <div className="settings">
        <p>Optional persona-specific announcements for start, pause, resume, tasks, breaks and mode changes, plus a refocus cue after 10 focus minutes. No microphone or activity monitoring.</p>
        <>
          <label className="voice-label" htmlFor={"voice-" + mode}>{profile.name} voice</label>
          <select className="voice-select" id={"voice-" + mode} value={voice ? selected : ""} onChange={e => { const value = e.target.value; stopVoice(); setVoiceChoices(prev=>({...prev,[mode]:value})); try { localStorage.setItem("orbit-voice-v4-" + mode, value); } catch {} }}>
            <option value="">Recorded neural voice (recommended)</option>
            {preferred.candidates.filter(v => v.voiceURI || v.name).map(v => <option key={v.voiceURI || v.name} value={v.voiceURI || v.name}>{v.name} ({v.lang})</option>)}
          </select>
          <label className="voice-label">{profile.name} recording
            <select className="voice-select" aria-label={ultron ? "Ultron recording" : "Jarvis recording"} value={delivery} onChange={e=>{
              stopVoice();const value=e.target.value;setDeliveries(prev=>({...prev,[mode]:value}));
              setVoiceChoices(prev=>({...prev,[mode]:""}));
              try{localStorage.setItem("orbit-cinema-delivery-"+mode,JSON.stringify(value));localStorage.setItem("orbit-voice-v4-"+mode,"")}catch{}
            }}>
              <option value="cinematic">{ultron ? "Cinema — controlled menace" : "Cinema — British baritone"}</option>
              <option value="original">{ultron ? "A3 — Original" : "A — Original"}</option>
              {ultron && <option value="resonant">A3 — Resonant</option>}
            </select>
          </label>
          <p className="voice-profile">{ultron ? "Low, slow, cold and commanding." : "Composed, measured and articulate."} Recorded voices are consistent across devices and available offline. Optional device voices may vary.</p>
          <label className="voice-rate">Delivery speed <output>{Math.round(rate*100)}%</output><input type="range" min=".8" max="1.2" step=".05" value={rate} onChange={e=>{const next={...rates,[mode]:Number(e.target.value)};setRates(next);try{localStorage.setItem("orbit-voice-rates",JSON.stringify(next))}catch{}}}/></label>
          <button aria-pressed={enabled} onClick={() => { if (!enabled) setDue(cueAfterTen(reset || remaining >= focusDuration - 600000 ? focusDuration : remaining)); setEnabled(!enabled); }}>{enabled ? "Disable" : "Enable"}</button>
          <button onClick={() => say()}>Test</button>
          <div className="cue-tests"><span>Preview</span>{[
            ["start","Start"],["pause","Pause"],["resume","Resume"],["finish","Finish"],["task","Task complete"],["break","Break"],...(profile.cues.mode ? [["mode","Mode switch"]] : [])
          ].map(([kind,label])=><button key={kind} onClick={()=>say(kind)}>{label} cue</button>)}</div>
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
  const [nativeFull,setNativeFull]=useState(()=>Boolean(document.fullscreenElement));
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [guideOpen,setGuideOpen]=useState(false);
  const [keyboardEnabled,setKeyboardEnabled]=useState(()=>read("orbit-keyboard-enabled",true));
  const [keyboardTab,setKeyboardTab]=useState(()=>read("orbit-keyboard-tab",true));
  const [focusView, setFocusView] = useState(false);
  const [booting,setBooting]=useState(true),[powerState,setPowerState]=useState("on");
  useEffect(()=>{if(!booting)return;const t=setTimeout(()=>setBooting(false),700);return()=>clearTimeout(t)},[booting]);
  useEffect(()=>{if(powerState!=="closing")return;const t=setTimeout(()=>setPowerState("off"),680);return()=>clearTimeout(t)},[powerState]);
  const powerDown=()=>{setBooting(false);setPowerState("closing")};
  const wakeOrbit=()=>{setPowerState("on");setBooting(true)};
  const focusAudio=useRef({level:0,bands:new Float32Array(12)});
  const focusBusy=useRef(false),focusCurrent=useRef(false),focusAnimation=useRef(null),focusDesired=useRef(false);
  focusCurrent.current=focusView;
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
  const todayKey = localDate(now);
  const dueSoon = tasks.filter(t => !t.completed && validDate(t.dueDate) && t.dueDate <= todayKey);
  const week = Array.from({length:7}, (_,i) => {
    const d = new Date(now); d.setDate(d.getDate() - 6 + i);
    return { label: d.toLocaleDateString(undefined,{weekday:"short"}), date: localDate(d), minutes: dayTotals.get(dayKey(d)) || 0 };
  });
  const peakMinutes = Math.max(1,...week.map(d=>d.minutes));

  const switchMode = target => setUltron(target);

  const animateFocusLayout = async next => {
    const root=document.documentElement;
    const transitionOK=typeof document.startViewTransition==="function"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&document.querySelector(".todo-page")?.dataset.waveMoving!=="true";
    if(!transitionOK){flushSync(()=>setFocusView(next));return}
    focusAnimation.current?.skipTransition();
    root.classList.add("focus-layout-transition");
    let transition;
    try{
      transition=document.startViewTransition(()=>flushSync(()=>setFocusView(next)));
      focusAnimation.current=transition;
      await transition.finished.catch(()=>{});
    }catch{flushSync(()=>setFocusView(next))}
    finally{if(focusAnimation.current===transition){focusAnimation.current=null;root.classList.remove("focus-layout-transition")}}
  };
  const toggleFocusView = async () => {
    const next=focusBusy.current?!focusDesired.current:!focusCurrent.current;
    focusDesired.current=next;
    if(focusBusy.current){focusAnimation.current?.skipTransition();return}
    focusBusy.current=true;
    try{
      if(!next){
        await animateFocusLayout(false);
        if(document.fullscreenElement)await document.exitFullscreen?.().catch(()=>{});
      }else{
        try{await document.documentElement.requestFullscreen?.()}catch{}
        await animateFocusLayout(true);
      }
    }finally{
      focusBusy.current=false;
      if(focusDesired.current!==focusCurrent.current)queueMicrotask(()=>toggleFocusView());
    }
  };
  useEffect(() => {
    const leave=()=>{if(focusCurrent.current&&!focusBusy.current){focusDesired.current=false;animateFocusLayout(false)}};
    const onFull=()=>setNativeFull(Boolean(document.fullscreenElement));
    const onKey=e=>{if(e.key==="Escape"&&!e.defaultPrevented&&!document.fullscreenElement&&!document.querySelector(".focus-audio[data-state=pending],dialog[open]"))leave()};
    document.addEventListener("fullscreenchange",onFull);
    window.addEventListener("keydown",onKey);
    return ()=>{document.removeEventListener("fullscreenchange",onFull);window.removeEventListener("keydown",onKey);focusAnimation.current?.skipTransition();document.documentElement.classList.remove("focus-layout-transition")};
  },[]);

  const saveDurations = e => {
    e.preventDefault();
    if (isRunning || paused) return;
    const form = new FormData(e.currentTarget);
    const config = getDurations({Focus:Number(form.get("focus"))*60000,Break:Number(form.get("break"))*60000});
    setFocus(f => ({ ...f, durations:config, timer:{ ...f.timer, left:config[f.timer.phase], deadline:null } }));
    e.currentTarget.closest("details")?.removeAttribute("open");
  };

  useSavedValue("orbit-keyboard-enabled", keyboardEnabled, setStorageError);
  useSavedValue("orbit-keyboard-tab", keyboardTab, setStorageError);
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
    if(!item)return;
    const wasFocused=document.activeElement?.closest(".task-item")?.dataset.taskId===String(id);
    if (!item.completed) {recordCompletion(item);setVoiceEvent({kind:"task"});}
    if (selected === id) choose(id);
    setTasks(
      tasks.map((task) =>
        task.id === id
          ? { ...task, completed: !task.completed }
          : task
      )
    );
    if(wasFocused)requestAnimationFrame(()=>{
      const row=[...document.querySelectorAll(".task-item[data-task-id]")].find(el=>el.dataset.taskId===String(id));
      const checkbox=row?.querySelector(".task-label input");
      if(checkbox?.getClientRects().length)checkbox.focus();
      else (document.querySelector(".queue>.task-list .task-label input")||document.querySelector(".completed-archive>summary")||document.querySelector(".add-row input"))?.focus();
    });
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

  const activeVisible=filter==="Completed"?visibleTasks:visibleTasks.filter(t=>!t.completed).sort((a,b)=>{
    if(a.id===selected)return -1;if(b.id===selected)return 1;
    const ad=validDate(a.dueDate)?a.dueDate:"9999",bd=validDate(b.dueDate)?b.dueDate:"9999";
    return ad.localeCompare(bd);
  });
  const completedVisible=filter==="All"?visibleTasks.filter(t=>t.completed):[];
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
    setVoiceEvent({kind:paused ? "resume" : phase === "Focus" ? "start" : "break"});
    updateTimer({ ...timer, deadline: start + left, taskId: paused ? taskId : selected,
      startedAt:paused ? timer.startedAt : start, taskLabel:paused ? timer.taskLabel : active?.text });
  };
  const pauseTimer = () => {
    const rest = deadline - Date.now();
    if (rest <= 0) setNow(Date.now());
    else {updateTimer({ ...timer, left: rest, deadline: null });setVoiceEvent({kind:"pause"});}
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
  const openLog = async () => {
    if(focusView)await toggleFocusView();
    setTimeout(()=>{const log=document.querySelector(".mission-log");if(log){log.open=true;log.scrollIntoView({block:"nearest",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}},60);
  };
  const focusNewTask = async () => {
    if(focusView)await toggleFocusView();
    requestAnimationFrame(()=>document.querySelector(".add-row input")?.focus());
  };
  const focusPulse=async()=>{if(!focusCurrent.current)await toggleFocusView();requestAnimationFrame(()=>document.querySelector(".focus-audio button")?.focus())};
  useOrbitShortcuts({
    palette:()=>setPaletteOpen(v=>!v),guide:()=>setGuideOpen(true),
    mode:()=>setUltron(v=>!v),jarvis:()=>switchMode(false),ultron:()=>switchMode(true),
    timer:isRunning?pauseTimer:startTimer,focus:toggleFocusView,newTask:focusNewTask,
    pulse:focusPulse,log:openLog
  },keyboardEnabled,keyboardTab);
  const commandActions = [
    {id:"keyboard-guide",label:"Keyboard shortcuts & preferences",subtitle:"? · Configure the control link",keywords:"tab keyboard hotkeys",run:()=>setGuideOpen(true)},
    {id:"switch-mode",label:"Switch interface mode",subtitle:"Tab / M",run:()=>setUltron(v=>!v)},
    {id:"pulse",label:"Focus audio controls",subtitle:"P · Computer or microphone visualiser",keywords:"sound motion",run:focusPulse},
    {id:"timer",label:isRunning?"Pause timer":paused?"Resume timer":"Start focus timer",subtitle:"T / Space · Focus controls",keywords:"start pause resume countdown",run:isRunning?pauseTimer:startTimer},
    {id:"reset",label:"Reset focus timer",subtitle:"Return to full focus duration",run:resetTimer},
    {id:"jarvis",label:"Switch to J.A.R.V.I.S.",subtitle:"Cyan interface",keywords:"jarvis blue mode",run:()=>switchMode(false)},
    {id:"ultron",label:"Switch to Ultron",subtitle:"Crimson interface",keywords:"red mode",run:()=>switchMode(true)},
    {id:"focus",label:focusView?"Exit focus view":"Open focus view",subtitle:"F · Distraction-free display",keywords:"fullscreen",run:toggleFocusView},
    {id:"float",label:mini?"Close floating timer":"Open floating timer",subtitle:"Timer window",keywords:"popup mini",run:openMini},
    {id:"log",label:"Open mission log and objectives",subtitle:"L · History and daily streak",keywords:"goal analytics",run:openLog},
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
            <button aria-keyshortcuts="J" aria-pressed={!ultron} onClick={() => switchMode(false)}><span className="sweep-label">Jarvis</span></button>
            <button aria-keyshortcuts="U" aria-pressed={ultron} onClick={() => switchMode(true)}><span className="sweep-label">Ultron</span></button>
          </div>
  );

  const controls = (
<div className="timer-controls">
            <button aria-keyshortcuts="T" className="timer-button" onClick={isRunning ? pauseTimer : startTimer}>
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
          <NaniteReactor ultron={ultron} fraction={remaining / durations[phase]} pulseSignal={focusAudio} />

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

  const renderTask = task => (
            <li
              key={task.id} data-task-id={task.id} data-focus={active?.id === task.id}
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
  );

  return (
    <main
      className={`todo-page ${ultron ? "ultron" : "jarvis"}${focusView ? " focus-view" : ""}${booting ? " orbit-booting" : ""}${powerState==="closing"?" orbit-closing":powerState==="off"?" orbit-off":""}`}
    >
      {powerState==="off" && <div className="orbit-standby"><button onClick={wakeOrbit} aria-label="Wake Orbit"><span>ORBIT</span><small>Wake system</small></button><small>{isRunning?"Your focus timer is still running.":"Standby. Your tasks are saved."}</small></div>}
      <section className="todo-card" inert={powerState!=="on"?true:undefined}>

        {/* HEADER */}
        <header className="top-row">
          <h1>
            <svg className="flow-logo" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path className="mark-jarvis" d="M20 2L36 11V29L20 38L4 29V11ZM10 14H30L20 30Z"/><path className="mark-ultron" d="M2 8L20 18L38 8L31 29L20 36L9 29ZM12 18L20 24L28 18"/>
            </svg>
            <span className="brand-lockup">ORBIT<small>FOCUS SYSTEM</small></span>
          </h1>
          <p className="today-date">{today}</p>
          <button type="button" className="command-toggle" aria-label="Open command palette" onClick={()=>setPaletteOpen(true)}><span className="sweep-label">Commands</span><kbd>Ctrl K</kbd></button>
          <VoiceCheck ultron={ultron} running={isRunning && phase === "Focus" && remaining > 0} remaining={remaining} reset={!locked} focusDuration={durations.Focus} event={voiceEvent} operational={powerState==="on"} />
          {modes}
          <button className="orbit-power" type="button" onClick={powerDown} aria-label="Power down Orbit"><span className="sweep-label">Power down</span></button>
        </header>
        {storageError && <p role="alert">Storage unavailable. Changes may not persist.</p>}
        <div className="workspace">
        {focusView && <header className="focus-header">
          <div className="focus-brand"><span>ORBIT</span><small>IMMERSIVE FOCUS</small></div>
          <div className="focus-header-status"><i aria-hidden="true"/>{isRunning?"Session active":paused?"Session paused":"Ready"}<span>{phase}</span></div>
          {modes}
          <div className="focus-exit-hint">{!nativeFull&&document.fullscreenEnabled?<button className="focus-fullscreen" type="button" onClick={()=>document.documentElement.requestFullscreen?.().catch(()=>{})}>Fullscreen</button>:<><kbd>F</kbd> Exit view</>}</div><button className="orbit-power" type="button" onClick={powerDown} aria-label="Power down Orbit"><span className="sweep-label">Power down</span></button>
        </header>}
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
          <button className="focus-view-toggle" onClick={toggleFocusView} aria-pressed={focusView}><span className="sweep-label">{focusView ? "Exit focus view" : "Focus view"}</span></button>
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
          {focusView && powerState!=="off" && <FocusPulseControls signal={focusAudio} enabled={powerState==="on"}/>}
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
        <div className="today-target">
          <div><span>Daily focus target</span><strong>{todayMinutes}/{goal} min</strong></div>
          <div className="objective-track" role="progressbar" aria-label="Daily target overview" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal,todayMinutes)}><i style={{width:Math.min(100,todayMinutes/goal*100)+"%"}}/></div>
          <small>{streak} day{streak===1?"":"s"} streak</small>
        </div>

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
                  <span className="sweep-label">{item}</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* TASK LIST */}
        <ul className="task-list">{activeVisible.map(renderTask)}</ul>
        {completedVisible.length>0 && <details className="completed-archive">
          <summary><span>Completed tasks</span><small>{completedVisible.length} archived</small></summary>
          <ul className="task-list">{completedVisible.map(renderTask)}</ul>
        </details>}
        {/* EMPTY STATE */}
        {activeVisible.length === 0 && (
          <div className="empty-state">
            {completedVisible.length>0 ? <><p>All caught up.</p><span>Completed tasks are archived below the working queue.</span></> : tasks.length === 0 ? (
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
        <footer className="orbit-tools"><button className="keyboard-help" type="button" onClick={()=>setGuideOpen(true)}>Keyboard shortcuts ?</button><InstallPrompt/><OrbitBackup tasks={tasks} focus={focus} ultron={ultron} onRestore={restoreData}/></footer>
      </section>
      {guideOpen && <KeyboardGuide enabled={keyboardEnabled} tabMode={keyboardTab} onEnabled={setKeyboardEnabled} onTab={setKeyboardTab} onClose={()=>setGuideOpen(false)}/>}
      {paletteOpen && <CommandPalette commands={commandActions} onClose={()=>setPaletteOpen(false)} onAdd={addQuickTask}/>}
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
