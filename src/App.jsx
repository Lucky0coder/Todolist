
import { useState, useEffect } from "react";
import "./App.css";
import "./bg.css";

const durations = { Focus: 1500000, Break: 300000 };

function App() {
  const [taskText, setTaskText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("All");
  const [dark, setDark] = useState(false);

  // Subtask input storage
  const [subtaskInputs, setSubtaskInputs] = useState({});

  // Focus timer
  const [phase, setPhase] = useState("Focus");
  const [remaining, setRemaining] = useState(durations.Focus);
  const [deadline, setDeadline] = useState(null);
  const isRunning = deadline !== null;
  const paused = !isRunning && remaining < durations[phase];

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
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Recalculate from the deadline even when background tabs delay callbacks.
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => setRemaining(Math.max(0, deadline - Date.now()));
    const interval = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  useEffect(() => {
    if (remaining !== 0) return;
    const next = phase === "Focus" ? "Break" : "Focus";
    setDeadline(null);
    setPhase(next);
    setRemaining(durations[next]);
  }, [remaining, phase]);

  const startTimer = () => setDeadline(Date.now() + remaining);
  const pauseTimer = () => {
    setRemaining(Math.max(0, deadline - Date.now()));
    setDeadline(null);
  };

  const resetTimer = () => {
    setDeadline(null);
    setPhase("Focus");
    setRemaining(durations.Focus);
  };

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
            YOUR PERSONAL TASK SPACE
          </div>

          <button
            className="theme-button"
            onClick={() => setDark(!dark)}
            aria-label="Toggle dark and light mode"
          >
            {dark ? "☀ Light" : "☾ Dark"}
          </button>
        </header>

        <h1>My To-Do List</h1>
        <p className="today-date">{today}</p>

        {/* ADD TASK */}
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

        {/* FOCUS TIMER */}
        <section className="timer-section">
          <div className="timer-heading" role="status">
            {phase} · {isRunning ? "Running" : paused ? "Paused" : "Ready"}
          </div>
          <div className="timer-display" role="timer" aria-label="Time remaining">
            {formatTime(Math.ceil(remaining / 1000))}
          </div>
          <div className="timer-track" aria-hidden="true">
            <div style={{ width: (100 * remaining / durations[phase]) + "%" }} />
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
        </section>

        {/* FILTERS */}
        <div className="tools-row">
          <div className="filters">
            {["All", "Active", "Completed"].map(
              (item) => (
                <button
                  key={item}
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
              key={task.id}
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

              <button
                className="delete-button"
                onClick={() => deleteTask(task.id)}
                aria-label={`Delete ${task.text}`}
              >
                
              </button>

              {/* SUBTASKS */}
              <div className="subtask-section">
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
                    placeholder="Add a smaller step..."
                  />

                  <button
                    className="subtask-add-button"
                    onClick={() =>
                      addSubtask(task.id)
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* EMPTY STATE */}
        {visibleTasks.length === 0 && (
          <div className="empty-state">
            {tasks.length === 0 ? (
              <>
                <div className="empty-icon">✦</div>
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

        {/* FOOTER */}
        <footer className="todo-footer">
          Small steps. Steady progress.
        </footer>

      </section>
    </main>
  );
}



export default App;
