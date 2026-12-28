import { useRef, useState } from "react";
import "./OrbitBackup.css";

const FORMAT = "orbit-local-backup";
const VERSION = 1;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_TEXT = 50000;
const DEFAULT_DURATIONS = { Focus: 1500000, Break: 300000 };

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const safeId = value => Number.isSafeInteger(value) && value >= 0 ||
  typeof value === "string" && /^[a-zA-Z0-9_.:-]{1,128}$/.test(value) &&
  !["__proto__", "constructor", "prototype"].includes(value);
const safeTimestamp = value => Number.isSafeInteger(value) && value >= 0 &&
  !Number.isNaN(new Date(value).getTime());
const safeText = value => typeof value === "string" && value.length <= MAX_TEXT &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function nullableId(value, message) {
  requireValue(value == null || safeId(value), message);
  return value ?? null;
}

function taskRecord(task, index) {
  const prefix = "Task " + (index + 1);
  requireValue(isObject(task) && safeId(task.id) && safeText(task.text) &&
    task.text.trim() && typeof task.completed === "boolean", prefix + " is invalid.");
  const subtasks = task.subtasks ?? [];
  requireValue(Array.isArray(subtasks) && subtasks.length <= 10000, prefix + " has invalid subtasks.");
  const seen = new Set();
  const clean = {
    id: task.id,
    text: task.text,
    completed: task.completed,
    subtasks: subtasks.map(step => {
      requireValue(isObject(step) && safeId(step.id) && safeText(step.text) &&
        step.text.trim() && typeof step.completed === "boolean", prefix + " has an invalid subtask.");
      requireValue(!seen.has(String(step.id)), prefix + " has duplicate subtask IDs.");
      seen.add(String(step.id));
      return { id: step.id, text: step.text, completed: step.completed };
    }),
  };
  if (task.dueDate != null && task.dueDate !== "") {
    requireValue(validDate(task.dueDate), prefix + " has an invalid due date.");
    clean.dueDate = task.dueDate;
  }
  if (task.priority != null && task.priority !== "") {
    requireValue(typeof task.priority === "string" && /^(low|medium|high)$/i.test(task.priority),
      prefix + " has an invalid priority.");
    clean.priority = task.priority.charAt(0).toUpperCase() + task.priority.slice(1).toLowerCase();
  }
  return clean;
}

function sessionRecord(session, index) {
  const prefix = "Session " + (index + 1);
  requireValue(isObject(session) && safeTimestamp(session.end), prefix + " has an invalid end time.");
  const clean = { end: session.end, taskId: nullableId(session.taskId, prefix + " has an invalid task ID.") };
  if (session.minutes != null) {
    requireValue(typeof session.minutes === "number" && Number.isFinite(session.minutes) &&
      session.minutes > 0 && session.minutes <= 180, prefix + " has an invalid duration.");
    clean.minutes = session.minutes;
  }
  if (session.taskLabel != null) {
    requireValue(safeText(session.taskLabel), prefix + " has an invalid task label.");
    clean.taskLabel = session.taskLabel;
  }
  if (safeTimestamp(session.startedAt)) clean.startedAt = session.startedAt;
  if (["carry","done"].includes(session.outcome)) clean.outcome = session.outcome;
  if (session.reflection != null) {
    requireValue(isObject(session.reflection), "Invalid reflection.");
    clean.reflection = {};
    for (const field of ["worked","missed","next"]) {
      const value = session.reflection[field];
      if (value == null) continue;
      requireValue(safeText(value), "Invalid reflection text.");
      clean.reflection[field] = value;
    }
  }
  if (own(session, "id")) {
    requireValue(safeId(session.id), prefix + " has an invalid ID.");
    clean.id = session.id;
  }
  return clean;
}

function settingsRecord(focus) {
  const config = focus.durations ?? DEFAULT_DURATIONS;
  requireValue(isObject(config) &&
    Number.isSafeInteger(config.Focus) && config.Focus % 60000 === 0 &&
    config.Focus >= 60000 && config.Focus <= 180 * 60000 &&
    Number.isSafeInteger(config.Break) && config.Break % 60000 === 0 &&
    config.Break >= 60000 && config.Break <= 60 * 60000, "Focus durations are invalid.");
  const goalMinutes = focus.goalMinutes ?? 60;
  requireValue(Number.isSafeInteger(goalMinutes) && goalMinutes >= 5 && goalMinutes <= 720,
    "Daily focus goal is invalid.");
  return { durations: { Focus: config.Focus, Break: config.Break }, goalMinutes };
}

function entries(items = [], missions = false) {
  requireValue(Array.isArray(items), "Invalid journal.");
  return items.map(({text,at,taskId}) => {
    requireValue(safeText(text) && safeTimestamp(at), "Invalid journal entry.");
    return missions ? {text,at,taskId:nullableId(taskId,"Invalid mission ID.")} : {text,at};
  });
}

function focusRecord(focus) {
  requireValue(isObject(focus) && isObject(focus.timer) && Array.isArray(focus.sessions) &&
    focus.sessions.length <= 50000, "Focus history is invalid.");
  const timer = focus.timer;
  requireValue(["Focus", "Break"].includes(timer.phase) && Number.isSafeInteger(timer.left) &&
    timer.left >= 0 && timer.left <= 180 * 60000 && (timer.deadline == null || safeTimestamp(timer.deadline)),
    "Timer data is invalid.");
  return {
    ...settingsRecord(focus),
    missions:entries(focus.missions,true),
    notes:entries(focus.notes),
    reviewEnd:safeTimestamp(focus.reviewEnd) ? focus.reviewEnd : null,
    selected: nullableId(focus.selected, "Selected task ID is invalid."),
    timer: {
      phase: timer.phase,
      ...(safeTimestamp(timer.startedAt) ? {startedAt:timer.startedAt} : {}),
      ...(safeText(timer.taskLabel) ? {taskLabel:timer.taskLabel} : {}),
      left: timer.left,
      deadline: timer.deadline ?? null,
      taskId: nullableId(timer.taskId, "Timer task ID is invalid."),
    },
    sessions: focus.sessions.map(sessionRecord),
  };
}

function checkData(data) {
  requireValue(isObject(data) && typeof data.ultron === "boolean" &&
    Array.isArray(data.tasks) && data.tasks.length <= 10000, "Orbit data is invalid.");
  const seen = new Set();
  const tasks = data.tasks.map((task, index) => {
    const clean = taskRecord(task, index);
    requireValue(!seen.has(String(clean.id)), "Backup contains duplicate task IDs.");
    seen.add(String(clean.id));
    return clean;
  });
  return { tasks, focus: focusRecord(data.focus), ultron: data.ultron };
}

export function makeOrbitBackup(data) {
  return { format: FORMAT, version: VERSION, createdAt: new Date().toISOString(), ...checkData(data) };
}

export function parseOrbitBackup(raw) {
  requireValue(typeof raw === "string" && new TextEncoder().encode(raw).length <= MAX_BYTES,
    "Choose a backup smaller than 5 MB.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("This is not valid JSON.");
  }
  requireValue(isObject(data) && data.format === FORMAT && data.version === VERSION,
    "Choose a version 1 Orbit backup JSON file.");
  const createdAt = data.createdAt;
  requireValue(typeof createdAt === "string" &&
    !Number.isNaN(Date.parse(createdAt)) && new Date(createdAt).toISOString() === createdAt,
    "Backup creation date is invalid.");
  return { createdAt, ...checkData(data) };
}

const taskFingerprint = task => {
  try {
    const { id, ...fields } = taskRecord(task, 0);
    return JSON.stringify(fields);
  } catch {
    return "";
  }
};

function stableToken(text) {
  // Two independent small hashes keep remaps deterministic across repeated imports.
  let a = 2166136261, b = 5381;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 16777619);
    b = Math.imul(b, 33) ^ code;
  }
  return (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
}

const effectiveMinutes = session => Number.isFinite(session.minutes) ? session.minutes : 25;
const sessionKey = session => JSON.stringify([session.end, session.taskId ?? null]);
const sessionLabelKey = session => typeof session.taskLabel === "string" && session.taskLabel
  ? JSON.stringify([session.end, session.taskLabel, effectiveMinutes(session)])
  : null;

function isIdle(focus) {
  return focus.timer?.phase === "Focus" && focus.timer?.deadline == null &&
    focus.timer?.taskId == null && focus.timer.left === (focus.durations?.Focus ?? DEFAULT_DURATIONS.Focus);
}

export function mergeOrbitBackup(current, incoming, { copySettings = false } = {}) {
  // Existing task records and live timer are never reset or overwritten by a merge.
  const tasks = [...current.tasks];
  const byId = new Map(tasks.map(task => [String(task.id), task]));
  const remap = new Map();
  let tasksAdded = 0, conflicts = 0, sessionsAdded = 0;
  for (const source of incoming.tasks) {
    const sourceKey = String(source.id);
    const fingerprint = taskFingerprint(source);
    let id = source.id;
    const match = byId.get(sourceKey);
    if (match && taskFingerprint(match) !== fingerprint) {
      const base = "import-" + stableToken(JSON.stringify([sourceKey, fingerprint]));
      let suffix = 0;
      do {
        id = base + (suffix ? "-" + suffix : "");
        suffix++;
      } while (byId.has(String(id)) && taskFingerprint(byId.get(String(id))) !== fingerprint);
      if (!byId.has(String(id))) conflicts++;
    }
    const existing = byId.get(String(id));
    if (existing) {
      remap.set(sourceKey, existing.id);
      continue;
    }
    const imported = { ...source, id };
    tasks.push(imported);
    byId.set(String(id), imported);
    remap.set(sourceKey, id);
    tasksAdded++;
  }

  const sessions = [...current.focus.sessions];
  const seenIds = new Set(sessions.filter(s => s.id != null).map(s => String(s.id)));
  const seenEndTasks = new Set(sessions.map(sessionKey));
  const seenLabels = new Set(sessions.map(sessionLabelKey).filter(Boolean));
  for (const source of incoming.focus.sessions) {
    let taskId = source.taskId;
    if (taskId != null) {
      const sourceKey = String(taskId);
      if (remap.has(sourceKey)) {
        taskId = remap.get(sourceKey);
      } else if (byId.has(sourceKey)) {
        const task = byId.get(sourceKey);
        // A historical reference may point to a task deleted on the source device.
        // Don't accidentally attribute it to an unrelated local task with the same ID.
        if (!source.taskLabel || task.text !== source.taskLabel) {
          const base = "history-" + stableToken(JSON.stringify([sourceKey, source.taskLabel ?? ""]));
          let id = base, suffix = 0;
          while (byId.has(id)) id = base + "-" + (++suffix);
          taskId = id;
        } else {
          taskId = task.id;
        }
      }
    }
    const session = { ...source, taskId };
    const key = sessionKey(session);
    const labelKey = sessionLabelKey(session);
    if ((session.id != null && seenIds.has(String(session.id))) ||
      seenEndTasks.has(key) || (labelKey && seenLabels.has(labelKey))) continue;
    sessions.push(session);
    if (session.id != null) seenIds.add(String(session.id));
    seenEndTasks.add(key);
    if (labelKey) seenLabels.add(labelKey);
    sessionsAdded++;
  }

  function mergeEntries(existing=[], imported=[]) {
    const rows = [...existing,...imported.map(row => row.taskId == null ? row :
      {...row,taskId:remap.get(String(row.taskId)) ?? row.taskId})];
    return [...new Map(rows.map(row=>[JSON.stringify([row.at,row.text,row.taskId]),row])).values()]
      .sort((a,b)=>b.at-a.at);
  }
  const settingsCopied = copySettings && isIdle(current.focus);
  const focus = {
    ...current.focus,
    notes:mergeEntries(current.focus.notes,incoming.focus.notes),
    missions:mergeEntries(current.focus.missions,incoming.focus.missions),
    sessions,
    ...(settingsCopied ? {
      durations: { ...incoming.focus.durations },
      goalMinutes: incoming.focus.goalMinutes,
      timer: { ...current.focus.timer, left: incoming.focus.durations.Focus },
    } : {}),
  };

  return {
    data: { tasks, focus, ultron: settingsCopied ? incoming.ultron : current.ultron },
    summary: { tasksAdded, sessionsAdded, conflicts, settingsCopied },
  };
}

function downloadBackup(data) {
  const backup = makeOrbitBackup(data);
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  requireValue(blob.size <= MAX_BYTES, "This backup is larger than 5 MB.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "orbit-backup-" + backup.createdAt.slice(0, 10) + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function OrbitBackup({ tasks, focus, ultron, onRestore }) {
  const [preview, setPreview] = useState(null);
  const [copySettings, setCopySettings] = useState(false);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);
  const requestRef = useRef(0);
  const idle = isIdle(focus);

  function saveBackup() {
    setError("");
    try {
      downloadBackup({ tasks, focus, ultron });
      setMessage("Backup download started. Keep the JSON file somewhere safe.");
    } catch (err) {
      setError(err.message || "Could not create the backup.");
    }
  }

  async function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const request = ++requestRef.current;
    setReading(true);
    setPreview(null);
    setMessage("");
    setError("");
    setCopySettings(false);
    try {
      requireValue(file.size <= MAX_BYTES, "Choose a backup smaller than 5 MB.");
      const backup = parseOrbitBackup(await file.text());
      if (request === requestRef.current) setPreview({ name: file.name, backup });
    } catch (err) {
      if (request === requestRef.current) setError(err.message || "Could not read the backup.");
    } finally {
      if (request === requestRef.current) setReading(false);
    }
  }

  function restore() {
    if (!preview) return;
    setError("");
    try {
      const { data, summary } = mergeOrbitBackup({ tasks, focus, ultron }, preview.backup, { copySettings });
      onRestore(data);
      setPreview(null);
      setCopySettings(false);
      setMessage("Merged " + summary.tasksAdded + " task(s) and " + summary.sessionsAdded + " session(s)." +
        (summary.conflicts ? " Preserved " + summary.conflicts + " conflicting task(s) separately." : "") +
        (summary.settingsCopied ? " Focus settings and theme copied." : " Existing settings and timer kept."));
    } catch (err) {
      setError(err.message || "Could not merge the backup.");
    }
  }

  return (
    <details className="orbit-backup">
      <summary>Data backup &amp; transfer</summary>
      <div className="orbit-backup-panel">
        <p>Move tasks and focus history between devices with a private JSON file. Nothing is uploaded.</p>
        <div className="orbit-backup-actions">
          <button type="button" onClick={saveBackup}>Export backup</button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={reading}>
            {reading ? "Reading backup…" : "Choose backup"}
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={chooseFile}
            tabIndex={-1} aria-label="Choose Orbit backup file" className="orbit-backup-file" />
        </div>
        {preview && (
          <section className="orbit-backup-preview" aria-label="Backup preview">
            <b>{preview.name}</b>
            <p>{preview.backup.tasks.length} tasks · {preview.backup.focus.sessions.length} focus sessions</p>
            <p>Created {new Date(preview.backup.createdAt).toLocaleString()}</p>
            <p>Merge keeps your existing tasks and history. Duplicates are skipped; conflicting tasks are kept separately.</p>
            <label className="orbit-backup-option">
              <input type="checkbox" checked={copySettings && idle} disabled={!idle}
                onChange={event => setCopySettings(event.target.checked)} />
              <span>Copy theme, focus durations and daily goal{idle ? "" : " (available when timer is idle)"}</span>
            </label>
            <div className="orbit-backup-actions">
              <button type="button" className="orbit-backup-merge" onClick={restore}>Merge backup</button>
              <button type="button" onClick={() => { setPreview(null); setCopySettings(false); }}>Cancel</button>
            </div>
          </section>
        )}
        {message && <p className="orbit-backup-result" role="status">{message}</p>}
        {error && <p className="orbit-backup-error" role="alert">{error}</p>}
      </div>
    </details>
  );
}

