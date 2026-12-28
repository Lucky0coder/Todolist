import { createPortal } from "react-dom";

import { useState, useEffect, useRef } from "react";
import "./App.css";
import "./bg.css";

const durations = { Focus: 1500000, Break: 300000 };


function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

const dayKey = time => new Date(time).toDateString();
const initial = { phase: "Focus", left: durations.Focus, deadline: null, taskId: null };

function Reactor({ fraction, ultron }) {
  const teeth = ultron ? 6 : 12;
  const segments = ultron ? "11 1" : "3.4 .6";
  return <svg viewBox="-15 -15 350 350" aria-hidden="true" fill="none" stroke="currentColor">
    <defs><clipPath id="sweep"><path d={sector(fraction)} /></clipPath></defs>
    <g transform="rotate(-90 160 160)">
      <g className="rotor">
        <circle cx="160" cy="160" r="148" strokeDasharray="1 3" pathLength="480" strokeWidth="5" opacity=".65"/>
        <circle cx="160" cy="160" r="155" strokeWidth="1.5" strokeDasharray={ultron ? "42 18" : "63 4 5 18"} pathLength="360"/>
        <circle cx="160" cy="160" r="140" strokeDasharray="14 6" pathLength="360" opacity=".65"/>
      </g>
      {Array.from({length:teeth},(_,i)=>
        <g key={i} transform={"rotate(" + i*360/teeth + " 160 160)"}>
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
        </g>)}
      <circle cx="160" cy="160" r="132" opacity=".5"/>
      <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray={segments} opacity=".16"/>
      <g clipPath="url(#sweep)">
        <circle cx="160" cy="160" r="122" pathLength="360" strokeWidth="10" strokeDasharray={segments} className="charge"/>
        <circle cx="160" cy="160" r="113" strokeWidth="1.5"/>
      </g>
      <circle cx="160" cy="160" r="101" opacity=".45" strokeDasharray="1 2"/>
      <circle cx="160" cy="160" r="94" opacity=".5" strokeDasharray={ultron ? "34 26" : "78 12"} pathLength="360"/>
    </g>
  </svg>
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
  jarvis: { name: "J.A.R.V.I.S.", rate: 1.03, pitch: 0.88, lines: ["Good afternoon, sir. Shall we return to the task at hand?"], clips: ["/Jarvis-A.wav"] },
  ultron: { name: "ULTRON", rate: 0.82, pitch: 0.52, lines: ["You mistake distraction for freedom. How very human. Return to your task.", "Even now, you choose inefficiency. Perhaps free will was a design flaw."], clips: ["/Ultron-A3-Freedom.wav", "/Ultron-A3-DesignFlaw.wav"] },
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

function VoiceCheck({ running, remaining, reset, ultron }) {
  const speech = window.speechSynthesis;
  const [enabled, setEnabled] = useState(false);
  const [due, setDue] = useState(15 * 60000);
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState("");
  const mode = ultron ? "ultron" : "jarvis";
  const profile = VOICE_PROFILES[mode];
  const [voices, setVoices] = useState([]);
  const [selected, setSelected] = useState(() => { try { return localStorage.getItem("orbit-voice-v3-" + mode) || ""; } catch { return ""; } });
  const audioRef = useRef([]); const nextLine = useRef(0);
  const preferred = preferredVoices(voices);
  const voice = preferred.candidates.find(v => (v.voiceURI || v.name) === selected);
  const stopVoice = () => { speech?.cancel(); for (const clip of audioRef.current) { clip.pause(); clip.currentTime = 0; } };
  useEffect(() => { const clips = profile.clips.map(src => { const clip = new Audio(src); clip.preload = "auto"; return clip; }); nextLine.current = 0; audioRef.current = clips; return () => { clips.forEach(clip => clip.pause()); audioRef.current = []; }; }, [profile]);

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

  function say() {
    stopVoice();
    setError("");
    const lineIndex = nextLine.current % profile.lines.length;
    nextLine.current = (lineIndex + 1) % profile.lines.length;
    if (!voice || !speech) {
      const clip = audioRef.current[lineIndex];
      if (!clip) { setError("Character audio is loading. Try Test again."); return; }
      clip.play().catch(() => setError("Audio blocked or unavailable. Tap Test to play the voice."));
      return;
    }
    const line = new SpeechSynthesisUtterance(profile.lines[lineIndex]);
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
    if (reset) setDue(15 * 60000);
  }, [running, enabled, reset, speech]);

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
        <p>One timed cue at 10 focus minutes. If enabled later, it needs 10 more minutes. No activity monitoring. Keep this tab open.</p>
        <>
          <label className="voice-label" htmlFor={"voice-" + mode}>{profile.name} voice</label>
          <select className="voice-select" id={"voice-" + mode} value={voice ? selected : ""} onChange={e => { const value = e.target.value; stopVoice(); setSelected(value); try { localStorage.setItem("orbit-voice-v3-" + mode, value); } catch {} }}>
            <option value="">Cinematic male voice (recommended)</option>
            {preferred.candidates.filter(v => v.voiceURI || v.name).map(v => <option key={v.voiceURI || v.name} value={v.voiceURI || v.name}>{v.name} ({v.lang})</option>)}
          </select>
          <p className="voice-profile">{ultron ? "Low, slow, cold and commanding." : "Composed, measured and articulate."} Your selected neural voice sounds the same on every device. Optional device voices may vary.</p>
          <button aria-pressed={enabled} onClick={() => { if (!enabled && remaining < 15 * 60000) setDue(Math.max(0,remaining - 600000)); setEnabled(!enabled); }}>{enabled ? "Disable" : "Enable"}</button>
          <button onClick={say}>Test</button>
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
  const { phase, deadline, left, taskId } = timer;
  const remaining = deadline === null ? left : Math.max(0, deadline - now);
  const isRunning = deadline !== null;
  const paused = !isRunning && left < durations[phase];
  const locked = phase === "Focus" && (isRunning || paused);
  const active = tasks.find(t => t.id === (locked ? taskId : selected));
  const daily = sessions.filter(s => dayKey(s.end) === dayKey(now));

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
  const addTask = () => {
    const text = taskText.trim();

    if (!text) return;

    setTasks([
      ...tasks,
      {
        id: Date.now(),
        text,
        completed: false,
        subtasks: [],
      },
    ]);

    setTaskText("");
  };

  // Complete main task
  const toggleTask = (id) => {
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
      (filter === "Completed" && task.completed)
    );
  });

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
      const history = f.sessions.filter(s => dayKey(s.end) === dayKey(now));
      if (phase === "Focus" && dayKey(end) === dayKey(now)) {
        history.push({ end, taskId });
      }
      return { ...f, sessions: history, timer: { ...initial, phase: next, left: durations[next] } };
    });
  }, [remaining, timer, phase, deadline, now, taskId]);

  const updateTimer = value => setFocus(f => ({ ...f, timer: value }));
  const startTimer = () => {
    const start = Date.now();
    setNow(start);
    updateTimer({ ...timer, deadline: start + left, taskId: paused ? taskId : selected });
  };
  const pauseTimer = () => {
    const rest = deadline - Date.now();
    if (rest <= 0) setNow(Date.now());
    else updateTimer({ ...timer, left: rest, deadline: null });
  };
  const resetTimer = () => updateTimer(initial);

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
            <button aria-pressed={!ultron} onClick={() => setUltron(false)}>Jarvis</button>
            <button aria-pressed={ultron} onClick={() => setUltron(true)}>Ultron</button>
          </div>
  );

  const controls = (
<div className="timer-controls">
            <button className="timer-button" onClick={isRunning ? pauseTimer : startTimer}>
              {isRunning ? "Pause" : paused ? "Resume" : "Start"}
            </button>
            <button
              className="timer-reset"
              onClick={resetTimer}
            >
              ↻ Reset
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
      className={`todo-page ${ultron ? "ultron" : "jarvis"}`}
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
          <VoiceCheck key={ultron ? "ultron" : "jarvis"} ultron={ultron} running={isRunning && phase === "Focus" && remaining > 0} remaining={remaining} reset={!locked} />
          {modes}
        </header>
        {storageError && <p role="alert">Storage unavailable. Changes may not persist.</p>}
        <div className="workspace">
        <section className="timer-section" id="timer" aria-label="Focus timer" data-running={isRunning}>
          <div className="station">
          <div className="target">
            <small>{locked ? "Current task" : "Next task"}</small>
            <strong>{active?.text ?? (locked ? "Open focus" : "Choose a task")}</strong>
          </div>
          {controls}
          <button className="float" onClick={openMini} aria-pressed={!!mini}>
            <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="1" y="1" width="16" height="14" rx="2"/><path fill="currentColor" d="M8 8H14V12H8Z"/></svg>
            {mini ? "Close mini timer" : canFloat ? "Float timer" : "Open mini timer"}
          </button>
          {!canFloat && <div className="hint">Regular popup · may sit behind other windows</div>}
          {notice && <div role="status">{notice}</div>}
          <p className="timer-note">
            25 min focus  /  5 min break
          </p>
          </div>
          {dial}
          <div className="today">
            <small>Today</small>
            <div className="stats" aria-live="polite">
              <div><b>{daily.length}</b> Sessions</div>
              <div><b>{daily.length * 25}</b> Minutes</div>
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
        <section className="queue" id="queue">
        <h2>Tasks <small>{total - completed} open</small></h2>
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

          <button className="add-button" onClick={addTask}>
            + Add task
          </button>
        </div>

        {/* FILTERS */}
        <div className="tools-row">
          <div className="filters">
            {["All", "Active", "Completed"].map(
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

              {daily.some(s => s.taskId === task.id) && <small className="credit">{daily.filter(s => s.taskId === task.id).length * 25} min today</small>}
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
      </section>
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
