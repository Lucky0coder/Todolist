import { useState } from "react";
import "./App.css";
import "./bg.css";
import mountain from "./Image/Screenshot 2026-11-30 180901.png";

function App() {
  const [taskText, setTaskText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [dark, setDark] = useState(false);

  const addTask = () => {
    const text = taskText.trim();
    if (!text) return;
    setTasks([...tasks, { id: Date.now(), text, priority, completed: false }]);
    setTaskText("");
    setPriority("Medium");
  };

  const toggleTask = (id) => {
    setTasks(tasks.map((task) => task.id === id ? { ...task, completed: !task.completed } : task));
  };

  const deleteTask = (id) => setTasks(tasks.filter((task) => task.id !== id));

  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);
  const visibleTasks = tasks.filter((task) => {
    const matchesFilter = filter === "All" || (filter === "Active" && !task.completed) || (filter === "Completed" && task.completed);
    return matchesFilter && task.text.toLowerCase().includes(search.toLowerCase());
  });
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
   <main
  className={`todo-page ${dark ? "dark" : "light"}`}
  style={{ "--wallpaper": `url(${mountain})` }}
>
      <section className="todo-card">
        <header className="top-row">
          <div className="eyebrow">YOUR PERSONAL TASK SPACE</div>
          <button className="theme-button" onClick={() => setDark(!dark)} aria-label="Toggle dark and light mode">
            {dark ? "☀ Light" : "☾ Dark"}
          </button>
        </header>
        <h1>My To-Do List</h1>
        <p className="today-date">{today}</p>

        <div className="add-row">
          <input value={taskText} onChange={(e) => setTaskText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTask()} placeholder="What needs to get done?" aria-label="New task" />
          <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Task priority">
            <option>Low</option><option>Medium</option><option>High</option>
          </select>
          <button className="add-button" onClick={addTask}>+ Add task</button>
        </div>

        <section className="progress-section">
          <div className="progress-labels"><span>{completed} of {total} completed</span><span>{progress}%</span></div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
        </section>

        <div className="tools-row">
          <div className="filters">
            { ["All", "Active", "Completed"].map((item) => <button key={item} className={filter === item ? "filter-button selected" : "filter-button"} onClick={() => setFilter(item)}>{item}</button>) }
          </div>
          <input className="search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="⌕  Search tasks" aria-label="Search tasks" />
        </div>

        <ul className="task-list">
          {visibleTasks.map((task) => (
            <li key={task.id} className={task.completed ? "task-item completed" : "task-item"}>
              <label className="task-label"><input type="checkbox" checked={task.completed} onChange={() => toggleTask(task.id)} /><span className="task-text">{task.text}</span></label>
              <span className={`priority-tag ${task.priority.toLowerCase()}`}>{task.priority}</span>
              <button className="delete-button" onClick={() => deleteTask(task.id)} aria-label={`Delete ${task.text}`}>×</button>
            </li>
          ))}
        </ul>

        {visibleTasks.length === 0 && <div className="empty-state">{tasks.length === 0 ? <><div className="empty-icon">✦</div><p>Your list is clear.</p><span>Add a task above to get started.</span></> : <><p>No matching tasks.</p><span>Try a different filter or search.</span></>}</div>}
        <footer className="todo-footer">Small steps. Steady progress.</footer>
      </section>
    </main>
  );
}

export default App;
