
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

function Reactor({ fraction }) {
  return <svg viewBox="0 0 320 320" aria-hidden="true" fill="none" stroke="currentColor">
    <g transform="rotate(-90 160 160)">
      {[153,145,136,123,111,102].map((r,i) =>
        <circle key={r} cx="160" cy="160" r={r} pathLength="360"
          strokeWidth={[1,6,2,10,3,1][i]}
          strokeDasharray={["82 8","1 2","24 6","28 2","2 4","360"][i]}
          opacity={[.36,.7,.6,.18,.65,.55][i]} />)}
      <circle cx="160" cy="160" r="123" pathLength="360" strokeWidth="9"
        strokeDasharray="28 2" className="charge"
        style={{clipPath:"url(#sweep)"}} />
      <clipPath id="sweep"><path d={sector(fraction)} /></clipPath>
      {Array.from({length:12},(_,i)=>
        <path key={i} transform={`rotate(${i*30} 160 160)`} d="M298 160h12" strokeWidth="3"/>)}
    </g>
  </svg>
}

function sector(fraction) {
  const angle = Math.min(fraction, .999999) * Math.PI * 2;
  return `M160 160H320 A160 160 0 ${fraction > .5 ? 1 : 0} 1 ${160+160*Math.cos(angle)} ${160+160*Math.sin(angle)}Z`;
}

function readTheme() {
  try { return localStorage.getItem("my-todo-theme") !== "light"; }
  catch { return true; }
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

function App() {
  const [taskText, setTaskText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [tasks, setTasks] = useState(() => read("my-todo-tasks", []));
  const [filter, setFilter] = useState("All");
  const [dark, setDark] = useState(() => readTheme());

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
  useSavedValue("my-todo-theme", dark ? "dark" : "light", setStorageError);
  useSavedValue("orbit-focus-v1", focus, setStorageError);

  useEffect(() => {
    const sync = ({ key }) => {
      if (key === "my-todo-tasks") setTasks(read(key, []));
      if (key === "my-todo-theme") setDark(readTheme());
      if (key === "orbit-focus-v1") {
        setNow(Date.now());
        setFocus(read(key, { timer: initial, selected: null, sessions: [] }));
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const choose = id => setFocus(f => ({ ...f, selected: f.selected === id ? null : id }));

  // Add main task
  const addTask = () => {
    const text = taskText.trim();

    if (!text) return;

    setTasks([
      ...tasks,
      {
        id: Date.now(),
        text,
        priority,
        completed: false,
        subtasks: [],
      },
    ]);

    setTaskText("");
    setPriority("Medium");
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

  return (
    <main
      className={`todo-page ${dark ? "dark" : "light"}`}
    >
      <section className="todo-card">

        {/* HEADER */}
        <header className="top-row">
          <div className="eyebrow">
            ◈  ORBIT
          </div>

          <button
            className="theme-button"
            onClick={() => setDark(!dark)}
            aria-label="Toggle dark and light mode"
          >
            {dark ? "☀ Light" : "☾ Dark"}
          </button>
        </header>

        <h1>Focus dashboard</h1>
        <p className="today-date">{today}</p>
        <nav><a href="#timer">Timer</a><a href="#queue">Tasks</a></nav>

        {storageError && <p role="alert">Storage unavailable. Changes may not persist.</p>}
        <div className="workspace">
        <section className="queue" id="queue">
        <h2>Task queue <small>{total - completed} open</small></h2>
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

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            aria-label="Task priority"
          >
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
          </select>

          <button className="add-button" onClick={addTask}>
            + Add task
          </button>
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

              <span
                className={`priority-tag ${task.priority.toLowerCase()}`}
              >
                {task.priority}
              </span>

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
                <summary>Steps · {task.subtasks.filter(t => t.completed).length}/{task.subtasks.length}</summary>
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
        {/* FOCUS TIMER */}
        <section className="timer-section" id="timer">
          <h2>Focus timer</h2>
          <div className="dial">
          <Reactor fraction={remaining / durations[phase]} />
          <div className="readout">
          <div className="timer-heading" role="status">
            {phase} · {isRunning ? "Running" : paused ? "Paused" : "Ready"}
          </div>
          <div className="timer-display" role="timer" aria-label="Time remaining">
            {formatTime(Math.ceil(remaining / 1000))}
          </div>
          <small>MIN : SEC</small>
          </div></div>
          <div className="target">
            <small>{locked ? "Current task" : "Next task"}</small>
            <strong>{active?.text ?? (locked ? "Open focus" : "No task selected")}</strong>
          </div>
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

          <p className="timer-note">
            25 minutes of focus · 5 minutes of rest
          </p>
        <div className="stats" aria-live="polite">
            <div><b>{daily.length}</b> Sessions today</div>
            <div><b>{daily.length * 25}</b> Minutes today</div>
          </div>
        </section>

        </div>

      </section>
    </main>
  );
}



export default App;
