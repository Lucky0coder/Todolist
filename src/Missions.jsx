import { useMemo, useState } from "react";

export function GoalPicker({ tasks, select, create }) {
  const [text, setText] = useState("");
  const open = tasks.filter(task => !task.completed);
  return <form className="goal-picker" onSubmit={event => {
    event.preventDefault();
    if (text.trim()) create(text.trim());
  }}>
    {open.length > 0 && <select aria-label="Choose one goal" value="" onChange={e => select(open[e.target.value].id)}>
      <option disabled value="">Choose a task</option>
      {open.map((task,i) => <option key={task.id} value={i}>{task.text}</option>)}
    </select>}
    <div><input aria-label="New focus goal" placeholder="One clear goal…" maxLength={2000} value={text}
      onChange={e => setText(e.target.value)}/><button disabled={!text.trim()}><span className="sweep-label">Set goal</span></button></div>
  </form>;
}

export function ThoughtPad({ notes, update }) {
  const [draft, setDraft] = useState("");
  return <details className="thoughts">
    <summary>Distraction pad{notes.length ? " · " + notes.length : ""}</summary>
    <form onSubmit={e => {
      e.preventDefault();
      if (!draft.trim()) return;
      update([{ text:draft.trim(), at:Date.now() }, ...notes]);
      setDraft("");
    }}>
      <input aria-label="Quick thought" value={draft} maxLength={2000} placeholder="Save for later…" onChange={e => setDraft(e.target.value)}/>
      <button disabled={!draft.trim()}>Save</button>
    </form>
    {notes.map((note,i) => <div key={note.at + "-" + i}><span>{note.text}</span>
      <button aria-label={"Remove thought " + note.text} onClick={() => update(notes.filter((_,j) => j !== i))}>×</button>
    </div>)}
  </details>;
}

const prompts = { worked:"What worked?", missed:"What didn’t?", next:"Next step" };
export function Reflection({ session, change }) {
  return <details className="reflection">
    <summary>{session.reflection ? "Reflection" : "Add a reflection · optional"}</summary>
    {Object.entries(prompts).map(([field,label]) => <label key={field}>{label}
      <input maxLength={1000} value={session.reflection?.[field] || ""}
        onChange={e => change({ reflection:{...session.reflection, [field]:e.target.value} })}/>
    </label>)}
  </details>;
}

export function Rest({ session, decide, change }) {
  return <section className="rest" aria-label="Between sessions">
    <small>Focus complete</small>
    <h2>{session.taskLabel}</h2>
    {!session.outcome ? <div>
      <button onClick={() => decide(true)}>Mark complete</button>
      <button onClick={() => decide(false)}>Carry forward</button>
    </div> : <p role="status">{session.outcome === "done" ? "Mission complete." : "Ready for your next session."} Relax your shoulders and look away from the screen.</p>}
    <Reflection session={session} change={change}/>
  </section>;
}

const hourLabel = hour => String(hour).padStart(2,"0") + ":00";
export function MissionHistory({ sessions, tasks, archive, today, change }) {
  const hours = useMemo(() => {
    const start = new Date(today + "T00:00:00");
    start.setDate(start.getDate()-6);
    const until = new Date(start);
    until.setDate(until.getDate()+7);
    const counts = Array(24).fill(0);
    sessions.forEach(s => {
      const time = new Date(s.startedAt ?? s.end - (s.minutes || 25)*60000);
      if (time >= start && time < until) counts[time.getHours()]++;
    });
    return counts.map((count,hour) => ({count,hour})).filter(h => h.count);
  },[sessions,today]);
  const peak = Math.max(0,...hours.map(h => h.count));
  const historical = tasks.filter(t => t.completed && !archive.some(a => a.taskId === t.id));
  const [limit,setLimit] = useState(10);
  const recent = sessions.map((session,index) => ({session,index})).sort((a,b) => b.session.end-a.session.end);
  return <div className="mission-history">
    <section>
      <h3>Best hours · last 7 days</h3>
      <p>{peak ? "Peak starts at " + hours.filter(h => h.count === peak).map(h => hourLabel(h.hour)).join(", ") : "Complete a session to see your strongest hours."}</p>
      {hours.map(h => <div className="hour" key={h.hour}>
        <span>{hourLabel(h.hour)}</span><i style={{width:100*h.count/peak+"%"}}/><b>{h.count}</b>
      </div>)}
      <p>Completed sessions by local start hour. Older starts are estimated from duration.</p>
    </section>
    <section>
      <h3>Completed missions · {archive.length + historical.length}</h3>
      {!archive.length && !historical.length && <p>Finished tasks will appear here.</p>}
      <div className="archive">{[...archive,...historical].map((item,i) =>
        <div key={i}>{item.text}<small>{item.at ? new Date(item.at).toLocaleString() : "Earlier completion"}</small></div>)}</div>
    </section>
    <section>
      <h3>Session journal</h3>
      {recent.slice(0,limit).map(({session:s,index}) => <article key={index}>
        <strong>{s.taskLabel || tasks.find(t=>t.id===s.taskId)?.text || "Open focus"}</strong>
        <small>{new Date(s.end).toLocaleString()} · {s.minutes || 25} min{s.outcome === "carry" ? " · Carried forward" : s.outcome === "done" ? " · Completed" : ""}</small>
        <Reflection session={s} change={patch=>change(index,patch)}/>
      </article>)}
      {limit < recent.length && <button onClick={()=>setLimit(limit+10)}>Show more</button>}
      {!recent.length && <p>No sessions yet.</p>}
    </section>
  </div>;
}
