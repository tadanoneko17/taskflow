import { useState, useMemo, useCallback, useEffect, useRef } from "react";

// ─── Utility helpers ───
const uid = () => Math.random().toString(36).slice(2, 10);
const fmt = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};
const STATUSES = ["todo", "in_progress", "done"];
const STATUS_LABEL = { todo: "未着手", in_progress: "進行中", done: "完了" };
const STATUS_COLOR = {
  todo: { bg: "#f3f4f6", text: "#374151", border: "#d1d5db" },
  in_progress: { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" },
  done: { bg: "#dcfce7", text: "#15803d", border: "#86efac" },
};
const PRIORITIES = ["low", "medium", "high"];
const PRIORITY_LABEL = { low: "低", medium: "中", high: "高" };
const PRIORITY_DOT = { low: "#9ca3af", medium: "#eab308", high: "#ef4444" };

const VIEWS = ["list", "kanban", "calendar"];
const VIEW_LABEL = { list: "リスト", kanban: "ボード", calendar: "カレンダー" };

// ─── localStorage helpers ───
const STORAGE_KEY = "taskflow-data";
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

// ─── Responsive hook ───
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth < breakpoint : false);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, [breakpoint]);
  return isMobile;
}

// SVG icons
const ListIcon = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>;
const BoardIcon = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="5" height="15" rx="1"/></svg>;
const CalIcon = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>;
const MenuIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>;
const PlusIcon = ({ size = 18 }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>;
const SearchIcon = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>;
const HomeIcon = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1"/></svg>;
const ChevL = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>;
const ChevR = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>;
const CloseIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>;

const VIEW_ICON = { list: <ListIcon />, kanban: <BoardIcon />, calendar: <CalIcon /> };

// ─── Default data ───
const defaultProjects = [
  { id: uid(), name: "個人", color: "#6366f1" },
  { id: uid(), name: "仕事", color: "#f59e0b" },
];
const makeSampleTasks = (projects) => [
  { id: uid(), title: "企画書を作成する", status: "todo", priority: "high", projectId: projects[1].id, dueDate: fmt(new Date(Date.now() + 86400000 * 2)), description: "Q2の企画書ドラフト" },
  { id: uid(), title: "デザインレビュー", status: "in_progress", priority: "medium", projectId: projects[1].id, dueDate: fmt(new Date(Date.now() + 86400000)), description: "" },
  { id: uid(), title: "買い物リスト作成", status: "todo", priority: "low", projectId: projects[0].id, dueDate: fmt(new Date()), description: "" },
  { id: uid(), title: "ジムに行く", status: "done", priority: "medium", projectId: projects[0].id, dueDate: fmt(new Date(Date.now() - 86400000)), description: "" },
];

// ─── Styles ───
const s = {
  fontFamily: "'Inter', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Meiryo', sans-serif",
  bg: "#fafafa", card: "#ffffff", sidebarBg: "#f5f5f5", border: "#e5e5e5",
  text: "#1a1a1a", textSecondary: "#666666", textMuted: "#999999",
  accent: "#4f46e5", accentHover: "#4338ca", danger: "#dc2626",
};
const inputBase = {
  width: "100%", boxSizing: "border-box", border: `1.5px solid ${s.border}`, borderRadius: 10,
  padding: "10px 14px", fontSize: 15, fontFamily: s.fontFamily, color: s.text, outline: "none",
  transition: "border-color 0.2s", WebkitAppearance: "none",
};
const labelBase = { display: "block", fontSize: 13, fontWeight: 600, color: s.textSecondary, marginBottom: 6 };

/* ── Modal ── */
function Modal({ open, onClose, title, children, isMobile }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: isMobile ? "flex-end" : "center", justifyContent: "center" }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }} />
      <div
        style={{
          position: "relative", background: "#fff", width: "100%",
          maxWidth: isMobile ? "100%" : 520, margin: isMobile ? 0 : "0 20px",
          padding: isMobile ? "24px 20px 40px" : 28,
          borderRadius: isMobile ? "20px 20px 0 0" : 16,
          boxShadow: "0 -4px 30px rgba(0,0,0,0.12)", maxHeight: "90vh", overflowY: "auto", fontFamily: s.fontFamily,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {isMobile && <div style={{ width: 40, height: 4, borderRadius: 2, background: "#ddd", margin: "0 auto 16px" }} />}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <h2 style={{ fontSize: isMobile ? 18 : 20, fontWeight: 700, color: s.text, margin: 0 }}>{title}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 28, color: "#aaa", cursor: "pointer", lineHeight: 1, padding: 4 }}>&times;</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Task Form ── */
function TaskForm({ task, projects, onSave, onCancel, isMobile }) {
  const [form, setForm] = useState(
    task || { title: "", status: "todo", priority: "medium", projectId: projects[0]?.id || "", dueDate: fmt(new Date()), description: "" }
  );
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const valid = form.title.trim() !== "";
  const gridCols = isMobile ? "1fr" : "1fr 1fr";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <label style={labelBase}>タイトル *</label>
        <input style={{ ...inputBase, fontSize: isMobile ? 16 : 15 }} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="タスク名を入力..." autoFocus onFocus={(e) => e.target.style.borderColor = s.accent} onBlur={(e) => e.target.style.borderColor = s.border} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: gridCols, gap: 12 }}>
        <div>
          <label style={labelBase}>ステータス</label>
          <select style={{ ...inputBase, cursor: "pointer" }} value={form.status} onChange={(e) => set("status", e.target.value)}>
            {STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABEL[st]}</option>)}
          </select>
        </div>
        <div>
          <label style={labelBase}>優先度</label>
          <select style={{ ...inputBase, cursor: "pointer" }} value={form.priority} onChange={(e) => set("priority", e.target.value)}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
          </select>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: gridCols, gap: 12 }}>
        <div>
          <label style={labelBase}>プロジェクト</label>
          <select style={{ ...inputBase, cursor: "pointer" }} value={form.projectId} onChange={(e) => set("projectId", e.target.value)}>
            <option value="">なし</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label style={labelBase}>期限</label>
          <input type="date" style={inputBase} value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </div>
      </div>
      <div>
        <label style={labelBase}>メモ</label>
        <textarea style={{ ...inputBase, resize: "none", minHeight: 80 }} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="メモを追加..." onFocus={(e) => e.target.style.borderColor = s.accent} onBlur={(e) => e.target.style.borderColor = s.border} />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 4 }}>
        <button onClick={onCancel} style={{ padding: "12px 20px", fontSize: 14, fontWeight: 600, color: s.textSecondary, background: "#f5f5f5", border: "none", borderRadius: 10, cursor: "pointer" }}>キャンセル</button>
        <button onClick={() => valid && onSave(form)} disabled={!valid} style={{ padding: "12px 24px", fontSize: 14, fontWeight: 600, color: "#fff", background: valid ? s.accent : "#ccc", border: "none", borderRadius: 10, cursor: valid ? "pointer" : "default", opacity: valid ? 1 : 0.5 }}>保存</button>
      </div>
    </div>
  );
}

/* ── Project Form ── */
function ProjectForm({ project, onSave, onCancel, isMobile }) {
  const colors = ["#6366f1", "#f59e0b", "#ef4444", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#14b8a6"];
  const [form, setForm] = useState(project || { name: "", color: colors[0] });
  const valid = form.name.trim() !== "";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <label style={labelBase}>プロジェクト名 *</label>
        <input style={{ ...inputBase, fontSize: isMobile ? 16 : 15 }} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="プロジェクト名..." autoFocus onFocus={(e) => e.target.style.borderColor = s.accent} onBlur={(e) => e.target.style.borderColor = s.border} />
      </div>
      <div>
        <label style={labelBase}>カラー</label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {colors.map((c) => (
            <button key={c} onClick={() => setForm((p) => ({ ...p, color: c }))} style={{ width: 40, height: 40, borderRadius: "50%", backgroundColor: c, border: form.color === c ? "3px solid #1a1a1a" : "3px solid transparent", cursor: "pointer" }} />
          ))}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8 }}>
        <button onClick={onCancel} style={{ padding: "12px 20px", fontSize: 14, fontWeight: 600, color: s.textSecondary, background: "#f5f5f5", border: "none", borderRadius: 10, cursor: "pointer" }}>キャンセル</button>
        <button onClick={() => valid && onSave(form)} disabled={!valid} style={{ padding: "12px 24px", fontSize: 14, fontWeight: 600, color: "#fff", background: valid ? s.accent : "#ccc", border: "none", borderRadius: 10, cursor: valid ? "pointer" : "default", opacity: valid ? 1 : 0.5 }}>保存</button>
      </div>
    </div>
  );
}

/* ── Status Badge ── */
function StatusBadge({ status, large }) {
  const c = STATUS_COLOR[status];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: large ? "5px 14px" : "3px 10px", borderRadius: 20, fontSize: large ? 14 : 12, fontWeight: 600, color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/* ── Task Card ── */
function TaskCard({ task, projects, onEdit, onDelete, onStatusChange, isMobile }) {
  const project = projects.find((p) => p.id === task.projectId);
  const overdue = task.dueDate && task.status !== "done" && new Date(task.dueDate) < new Date(fmt(new Date()));
  const [hovered, setHovered] = useState(false);
  return (
    <div
      style={{
        background: "#fff", border: `1.5px solid ${hovered ? "#d0d0d0" : "#ebebeb"}`, borderRadius: 14,
        padding: isMobile ? "14px 14px" : "16px 18px",
        cursor: "pointer", transition: "all 0.15s", boxShadow: hovered ? "0 4px 12px rgba(0,0,0,0.06)" : "none",
      }}
      onClick={() => onEdit(task)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <button
          style={{
            marginTop: 2, width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            border: task.status === "done" ? "none" : "2.5px solid #ccc", background: task.status === "done" ? "#22c55e" : "transparent", cursor: "pointer",
          }}
          onClick={(e) => { e.stopPropagation(); onStatusChange(task.id, task.status === "done" ? "todo" : "done"); }}
        >
          {task.status === "done" && <svg width="14" height="14" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: task.status === "done" ? "#bbb" : s.text, textDecoration: task.status === "done" ? "line-through" : "none", margin: 0, lineHeight: 1.4 }}>
            {task.title}
          </p>
          {task.description && (
            <p style={{ fontSize: 13, color: "#999", margin: "4px 0 0", lineHeight: 1.4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{task.description}</p>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
            {project && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, color: s.textSecondary, fontWeight: 500 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: project.color, flexShrink: 0 }} />
                {project.name}
              </span>
            )}
            {task.dueDate && (
              <span style={{ fontSize: 13, fontWeight: 500, color: overdue ? "#dc2626" : "#999" }}>
                {overdue ? "期限切れ " : ""}{task.dueDate}
              </span>
            )}
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 500, color: s.textSecondary }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: PRIORITY_DOT[task.priority] }} />
              {PRIORITY_LABEL[task.priority]}
            </span>
          </div>
        </div>
        {/* Delete - always visible on mobile */}
        <button
          style={{ opacity: isMobile ? 0.6 : hovered ? 1 : 0, background: "none", border: "none", fontSize: 22, color: "#ccc", cursor: "pointer", padding: 4, lineHeight: 1, transition: "opacity 0.15s" }}
          onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
        >&times;</button>
      </div>
    </div>
  );
}

/* ── List View ── */
function ListView({ tasks, projects, selectedProject, onEdit, onDelete, onStatusChange, isMobile }) {
  const grouped = useMemo(() => {
    const filtered = selectedProject ? tasks.filter((t) => t.projectId === selectedProject) : tasks;
    return STATUSES.map((st) => ({ status: st, items: filtered.filter((t) => t.status === st) }));
  }, [tasks, selectedProject]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {grouped.map(({ status, items }) => (
        <div key={status}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <StatusBadge status={status} large />
            <span style={{ fontSize: 14, color: "#aaa", fontWeight: 600 }}>{items.length}</span>
          </div>
          {items.length === 0 ? (
            <p style={{ fontSize: 14, color: "#ccc", paddingLeft: 8 }}>タスクなし</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((t) => <TaskCard key={t.id} task={t} projects={projects} onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} isMobile={isMobile} />)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Kanban View ── */
function KanbanView({ tasks, projects, selectedProject, onEdit, onDelete, onStatusChange, isMobile }) {
  const filtered = selectedProject ? tasks.filter((t) => t.projectId === selectedProject) : tasks;
  const [draggedId, setDraggedId] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  if (isMobile) {
    // Mobile: vertical stacked columns
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {STATUSES.map((status) => {
          const items = filtered.filter((t) => t.status === status);
          return (
            <div key={status} style={{ background: "#f7f7f7", borderRadius: 16, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <StatusBadge status={status} large />
                <span style={{ fontSize: 14, color: "#aaa", fontWeight: 600 }}>{items.length}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {items.map((t) => <TaskCard key={t.id} task={t} projects={projects} onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} isMobile={isMobile} />)}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20, minHeight: 400 }}>
      {STATUSES.map((status) => {
        const items = filtered.filter((t) => t.status === status);
        return (
          <div
            key={status}
            style={{ background: dragOver === status ? "#eef2ff" : "#f7f7f7", borderRadius: 16, padding: 16, transition: "background 0.2s", border: dragOver === status ? "2px dashed #6366f1" : "2px solid transparent" }}
            onDragOver={(e) => { e.preventDefault(); setDragOver(status); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={() => { if (draggedId) { onStatusChange(draggedId, status); setDraggedId(null); } setDragOver(null); }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <StatusBadge status={status} large />
              <span style={{ fontSize: 14, color: "#aaa", fontWeight: 600 }}>{items.length}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((t) => (
                <div key={t.id} draggable onDragStart={() => setDraggedId(t.id)} onDragEnd={() => { setDraggedId(null); setDragOver(null); }} style={{ opacity: draggedId === t.id ? 0.5 : 1 }}>
                  <TaskCard task={t} projects={projects} onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} isMobile={false} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Calendar View ── */
function CalendarView({ tasks, projects, selectedProject, onEdit, calendarDate, setCalendarDate, isMobile }) {
  const filtered = selectedProject ? tasks.filter((t) => t.projectId === selectedProject) : tasks;
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = fmt(new Date());
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const tasksByDate = useMemo(() => {
    const map = {};
    filtered.forEach((t) => { if (t.dueDate) { (map[t.dueDate] = map[t.dueDate] || []).push(t); } });
    return map;
  }, [filtered]);
  const prevMonth = () => setCalendarDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCalendarDate(new Date(year, month + 1, 1));
  const dayNames = ["日", "月", "火", "水", "木", "金", "土"];
  const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
  const navBtn = { background: "none", border: `1.5px solid ${s.border}`, borderRadius: 10, padding: "8px 12px", cursor: "pointer", display: "flex", alignItems: "center", color: s.textSecondary };
  const cellH = isMobile ? 56 : 100;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <button onClick={prevMonth} style={navBtn}><ChevL /></button>
        <h3 style={{ fontSize: isMobile ? 17 : 20, fontWeight: 700, color: s.text, margin: 0 }}>{year}年 {monthNames[month]}</h3>
        <button onClick={nextMonth} style={navBtn}><ChevR /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 1, background: "#e5e5e5", borderRadius: 12, overflow: "hidden" }}>
        {dayNames.map((d, i) => (
          <div key={d} style={{ background: "#f5f5f5", textAlign: "center", fontSize: isMobile ? 11 : 13, fontWeight: 700, color: i === 0 ? "#dc2626" : i === 6 ? "#2563eb" : s.textSecondary, padding: isMobile ? "6px 0" : "10px 0" }}>{d}</div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={`e${i}`} style={{ background: "#fafafa", minHeight: cellH }} />;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const dayTasks = tasksByDate[dateStr] || [];
          const isToday = dateStr === today;
          const dow = (firstDay + day - 1) % 7;
          return (
            <div key={dateStr} style={{ background: "#fff", minHeight: cellH, padding: isMobile ? 4 : 8, outline: isToday ? "2.5px solid #4f46e5" : "none", outlineOffset: -1 }}>
              <div style={{ fontSize: isMobile ? 12 : 14, fontWeight: isToday ? 800 : 500, color: isToday ? "#4f46e5" : dow === 0 ? "#dc2626" : dow === 6 ? "#2563eb" : s.textSecondary, marginBottom: 4, textAlign: isMobile ? "center" : "left" }}>
                {isToday ? (
                  <span style={{ background: "#4f46e5", color: "#fff", borderRadius: "50%", width: isMobile ? 22 : 28, height: isMobile ? 22 : 28, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: isMobile ? 11 : 14 }}>{day}</span>
                ) : day}
              </div>
              {!isMobile && (
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {dayTasks.slice(0, 3).map((t) => {
                    const proj = projects.find((p) => p.id === t.projectId);
                    return (
                      <div key={t.id} onClick={() => onEdit(t)} style={{
                        fontSize: 12, fontWeight: 500, padding: "3px 6px", borderRadius: 6, cursor: "pointer",
                        color: t.status === "done" ? "#bbb" : s.text, textDecoration: t.status === "done" ? "line-through" : "none",
                        background: proj ? proj.color + "18" : "#f3f4f6", borderLeft: `3px solid ${proj?.color || "#d1d5db"}`,
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      }}>
                        {t.title}
                      </div>
                    );
                  })}
                  {dayTasks.length > 3 && <div style={{ fontSize: 11, color: "#999", paddingLeft: 4 }}>+{dayTasks.length - 3}</div>}
                </div>
              )}
              {isMobile && dayTasks.length > 0 && (
                <div style={{ display: "flex", gap: 3, justifyContent: "center", flexWrap: "wrap" }}>
                  {dayTasks.slice(0, 3).map((t) => {
                    const proj = projects.find((p) => p.id === t.projectId);
                    return <div key={t.id} onClick={() => onEdit(t)} style={{ width: 6, height: 6, borderRadius: "50%", background: proj?.color || "#999", cursor: "pointer" }} />;
                  })}
                  {dayTasks.length > 3 && <div style={{ fontSize: 9, color: "#999" }}>+{dayTasks.length - 3}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Mobile Drawer Sidebar ── */
function MobileDrawer({ open, onClose, projects, selectedProject, setSelectedProject, onAddProject, taskCounts }) {
  const sideItem = (active) => ({
    width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 12,
    fontSize: 16, fontWeight: active ? 600 : 500, color: active ? s.text : s.textSecondary,
    background: active ? "#fff" : "transparent", boxShadow: active ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
    border: "none", cursor: "pointer", textAlign: "left", fontFamily: s.fontFamily,
  });
  return (
    <>
      {open && <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.4)" }} onClick={onClose} />}
      <div style={{
        position: "fixed", top: 0, left: 0, bottom: 0, width: 280, zIndex: 90,
        background: s.sidebarBg, fontFamily: s.fontFamily, padding: "20px 12px",
        transform: open ? "translateX(0)" : "translateX(-100%)", transition: "transform 0.25s ease",
        boxShadow: open ? "4px 0 20px rgba(0,0,0,0.1)" : "none", overflowY: "auto",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, background: s.accent, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="18" height="18" fill="white" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>
            </div>
            <span style={{ fontSize: 18, fontWeight: 800, color: s.text }}>TaskFlow</span>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: s.textSecondary }}><CloseIcon /></button>
        </div>

        <button onClick={() => { setSelectedProject(null); onClose(); }} style={sideItem(!selectedProject)}>
          <HomeIcon />
          <span style={{ flex: 1 }}>すべて</span>
          <span style={{ fontSize: 14, color: "#aaa", fontWeight: 600 }}>{taskCounts.all}</span>
        </button>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "24px 16px 10px" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.08em" }}>プロジェクト</span>
          <button onClick={() => { onAddProject(); onClose(); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#aaa", padding: 4, display: "flex" }}>
            <PlusIcon size={18} />
          </button>
        </div>

        {projects.map((p) => (
          <div key={p.id} style={{ ...sideItem(selectedProject === p.id), marginBottom: 2, position: "relative" }} onClick={() => { setSelectedProject(p.id); onClose(); }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
            <span style={{ fontSize: 14, color: "#aaa", fontWeight: 600 }}>{taskCounts[p.id] || 0}</span>
          </div>
        ))}
      </div>
    </>
  );
}

/* ── Desktop Sidebar ── */
function Sidebar({ projects, selectedProject, setSelectedProject, onAddProject, onDeleteProject, taskCounts }) {
  const [hoveredProject, setHoveredProject] = useState(null);
  const sideItem = (active) => ({
    width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 10,
    fontSize: 15, fontWeight: active ? 600 : 500, color: active ? s.text : s.textSecondary,
    background: active ? "#fff" : "transparent", boxShadow: active ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
    border: "none", cursor: "pointer", textAlign: "left", transition: "all 0.15s", fontFamily: s.fontFamily,
  });
  return (
    <div style={{ width: 260, background: s.sidebarBg, borderRight: `1.5px solid ${s.border}`, display: "flex", flexDirection: "column", height: "100%", fontFamily: s.fontFamily }}>
      <div style={{ padding: "24px 20px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, background: s.accent, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" fill="white" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>
          </div>
          <span style={{ fontSize: 18, fontWeight: 800, color: s.text }}>TaskFlow</span>
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "0 10px" }}>
        <button onClick={() => setSelectedProject(null)} style={sideItem(!selectedProject)}>
          <HomeIcon />
          <span style={{ flex: 1 }}>すべて</span>
          <span style={{ fontSize: 13, color: "#aaa", fontWeight: 600 }}>{taskCounts.all}</span>
        </button>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "24px 14px 10px", marginTop: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.08em" }}>プロジェクト</span>
          <button onClick={onAddProject} style={{ background: "none", border: "none", cursor: "pointer", color: "#aaa", padding: 4, display: "flex", borderRadius: 6 }}>
            <PlusIcon size={18} />
          </button>
        </div>
        {projects.map((p) => (
          <div key={p.id} style={{ ...sideItem(selectedProject === p.id), marginBottom: 2, position: "relative" }} onClick={() => setSelectedProject(p.id)} onMouseEnter={() => setHoveredProject(p.id)} onMouseLeave={() => setHoveredProject(null)}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
            <span style={{ fontSize: 13, color: "#aaa", fontWeight: 600 }}>{taskCounts[p.id] || 0}</span>
            {hoveredProject === p.id && (
              <button style={{ position: "absolute", right: 8, background: "none", border: "none", cursor: "pointer", color: "#ccc", padding: 4, fontSize: 16 }} onClick={(e) => { e.stopPropagation(); onDeleteProject(p.id); }}>&times;</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ──────────── Main App ──────────── */
export default function App() {
  const isMobile = useIsMobile();
  const isInitialized = useRef(false);

  const [projects, setProjects] = useState(() => {
    const saved = loadFromStorage();
    return saved?.projects || defaultProjects;
  });
  const [tasks, setTasks] = useState(() => {
    const saved = loadFromStorage();
    return saved?.tasks || makeSampleTasks(projects);
  });
  const [view, setView] = useState("list");
  const [selectedProject, setSelectedProject] = useState(null);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [taskModal, setTaskModal] = useState(null);
  const [projectModal, setProjectModal] = useState(null);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Persist to localStorage
  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true;
      return;
    }
    saveToStorage({ projects, tasks });
  }, [projects, tasks]);

  const addTask = (form) => { setTasks((p) => [{ ...form, id: uid() }, ...p]); setTaskModal(null); };
  const updateTask = (form) => { setTasks((p) => p.map((t) => (t.id === form.id ? { ...t, ...form } : t))); setTaskModal(null); };
  const deleteTask = (id) => setTasks((p) => p.filter((t) => t.id !== id));
  const changeStatus = useCallback((id, status) => setTasks((p) => p.map((t) => (t.id === id ? { ...t, status } : t))), []);
  const addProject = (form) => { setProjects((p) => [...p, { ...form, id: uid() }]); setProjectModal(null); };
  const updateProject = (form) => { setProjects((p) => p.map((pr) => (pr.id === form.id ? { ...pr, ...form } : pr))); setProjectModal(null); };
  const deleteProject = (id) => {
    setProjects((p) => p.filter((pr) => pr.id !== id));
    setTasks((p) => p.map((t) => (t.projectId === id ? { ...t, projectId: "" } : t)));
    if (selectedProject === id) setSelectedProject(null);
  };
  const taskCounts = useMemo(() => {
    const counts = { all: tasks.length };
    projects.forEach((p) => { counts[p.id] = tasks.filter((t) => t.projectId === p.id).length; });
    return counts;
  }, [tasks, projects]);
  const displayTasks = useMemo(() => {
    if (!search.trim()) return tasks;
    const q = search.toLowerCase();
    return tasks.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  }, [tasks, search]);
  const stats = useMemo(() => {
    const f = selectedProject ? tasks.filter((t) => t.projectId === selectedProject) : tasks;
    return { total: f.length, done: f.filter((t) => t.status === "done").length, inProgress: f.filter((t) => t.status === "in_progress").length };
  }, [tasks, selectedProject]);
  const currentProjectName = selectedProject ? projects.find((p) => p.id === selectedProject)?.name || "" : "すべてのタスク";

  const viewBtn = (active) => ({
    display: "flex", alignItems: "center", gap: 6, padding: isMobile ? "7px 12px" : "8px 16px", borderRadius: 10,
    fontSize: isMobile ? 13 : 14, fontWeight: 600, color: active ? s.text : "#999",
    background: active ? "#fff" : "transparent", boxShadow: active ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
    border: "none", cursor: "pointer",
  });

  /* ─── MOBILE LAYOUT ─── */
  if (isMobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: s.bg, fontFamily: s.fontFamily }}>
        <MobileDrawer
          open={drawerOpen} onClose={() => setDrawerOpen(false)}
          projects={projects} selectedProject={selectedProject} setSelectedProject={setSelectedProject}
          onAddProject={() => setProjectModal("new")} onDeleteProject={deleteProject} taskCounts={taskCounts}
        />

        {/* Mobile Header */}
        <div style={{ background: "#fff", borderBottom: `1.5px solid ${s.border}`, padding: "14px 16px", position: "sticky", top: 0, zIndex: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={() => setDrawerOpen(true)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: s.text, display: "flex" }}><MenuIcon /></button>
              <h1 style={{ fontSize: 20, fontWeight: 800, color: s.text, margin: 0 }}>{currentProjectName}</h1>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setSearchOpen(!searchOpen)} style={{ background: "none", border: "none", cursor: "pointer", padding: 6, color: s.textSecondary, display: "flex" }}><SearchIcon /></button>
              <button onClick={() => setTaskModal("new")} style={{ background: s.accent, border: "none", borderRadius: 10, padding: "8px 10px", cursor: "pointer", display: "flex", color: "#fff" }}><PlusIcon size={20} /></button>
            </div>
          </div>

          {searchOpen && (
            <div style={{ marginBottom: 10 }}>
              <input
                style={{ ...inputBase, fontSize: 16, background: "#f7f7f7" }}
                value={search} onChange={(e) => setSearch(e.target.value)} placeholder="検索..."
                autoFocus
              />
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 3, background: "#eee", borderRadius: 10, padding: 2 }}>
              {VIEWS.map((v) => (
                <button key={v} onClick={() => setView(v)} style={viewBtn(view === v)}>
                  {VIEW_ICON[v]} {VIEW_LABEL[v]}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, fontSize: 12, fontWeight: 600 }}>
              <span style={{ color: "#2563eb" }}>{stats.inProgress}</span>
              <span style={{ color: "#16a34a" }}>{stats.done}/{stats.total}</span>
            </div>
          </div>
        </div>

        {/* Mobile Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          {view === "list" && <ListView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} onDelete={deleteTask} onStatusChange={changeStatus} isMobile />}
          {view === "kanban" && <KanbanView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} onDelete={deleteTask} onStatusChange={changeStatus} isMobile />}
          {view === "calendar" && <CalendarView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} calendarDate={calendarDate} setCalendarDate={setCalendarDate} isMobile />}
        </div>

        {/* Modals */}
        <Modal open={taskModal !== null} onClose={() => setTaskModal(null)} title={taskModal === "new" ? "新規タスク" : "タスク編集"} isMobile>
          {taskModal && <TaskForm task={taskModal === "new" ? null : taskModal} projects={projects} onSave={(form) => (taskModal === "new" ? addTask({ ...form, projectId: form.projectId || (selectedProject || "") }) : updateTask(form))} onCancel={() => setTaskModal(null)} isMobile />}
        </Modal>
        <Modal open={projectModal !== null} onClose={() => setProjectModal(null)} title={projectModal === "new" ? "新規プロジェクト" : "プロジェクト編集"} isMobile>
          {projectModal && <ProjectForm project={projectModal === "new" ? null : projectModal} onSave={(form) => (projectModal === "new" ? addProject(form) : updateProject(form))} onCancel={() => setProjectModal(null)} isMobile />}
        </Modal>
      </div>
    );
  }

  /* ─── DESKTOP LAYOUT ─── */
  return (
    <div style={{ display: "flex", height: "100vh", background: s.bg, fontFamily: s.fontFamily }}>
      <Sidebar projects={projects} selectedProject={selectedProject} setSelectedProject={setSelectedProject} onAddProject={() => setProjectModal("new")} onDeleteProject={deleteProject} taskCounts={taskCounts} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Header */}
        <div style={{ borderBottom: `1.5px solid ${s.border}`, padding: "20px 32px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: s.text, margin: 0 }}>{currentProjectName}</h1>
            <button
              onClick={() => setTaskModal("new")}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 22px", background: s.accent, color: "#fff", fontSize: 15, fontWeight: 700, borderRadius: 12, border: "none", cursor: "pointer", boxShadow: "0 2px 8px rgba(79,70,229,0.3)" }}
              onMouseEnter={(e) => e.currentTarget.style.background = s.accentHover}
              onMouseLeave={(e) => e.currentTarget.style.background = s.accent}
            >
              <PlusIcon /> 新規タスク
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, background: "#eee", borderRadius: 12, padding: 3 }}>
              {VIEWS.map((v) => (
                <button key={v} onClick={() => setView(v)} style={viewBtn(view === v)}>
                  {VIEW_ICON[v]} {VIEW_LABEL[v]}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 14, fontWeight: 600 }}>
                <span style={{ color: "#aaa" }}>{stats.total} タスク</span>
                <span style={{ color: "#2563eb" }}>{stats.inProgress} 進行中</span>
                <span style={{ color: "#16a34a" }}>{stats.done} 完了</span>
              </div>
              <div style={{ position: "relative" }}>
                <svg style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#aaa" }} width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                <input style={{ ...inputBase, paddingLeft: 38, width: 220, background: "#fff" }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="検索..." onFocus={(e) => e.target.style.borderColor = s.accent} onBlur={(e) => e.target.style.borderColor = s.border} />
              </div>
            </div>
          </div>
        </div>
        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: 32 }}>
          {view === "list" && <ListView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} onDelete={deleteTask} onStatusChange={changeStatus} isMobile={false} />}
          {view === "kanban" && <KanbanView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} onDelete={deleteTask} onStatusChange={changeStatus} isMobile={false} />}
          {view === "calendar" && <CalendarView tasks={displayTasks} projects={projects} selectedProject={selectedProject} onEdit={(t) => setTaskModal(t)} calendarDate={calendarDate} setCalendarDate={setCalendarDate} isMobile={false} />}
        </div>
      </div>
      <Modal open={taskModal !== null} onClose={() => setTaskModal(null)} title={taskModal === "new" ? "新規タスク" : "タスク編集"} isMobile={false}>
        {taskModal && <TaskForm task={taskModal === "new" ? null : taskModal} projects={projects} onSave={(form) => (taskModal === "new" ? addTask({ ...form, projectId: form.projectId || (selectedProject || "") }) : updateTask(form))} onCancel={() => setTaskModal(null)} isMobile={false} />}
      </Modal>
      <Modal open={projectModal !== null} onClose={() => setProjectModal(null)} title={projectModal === "new" ? "新規プロジェクト" : "プロジェクト編集"} isMobile={false}>
        {projectModal && <ProjectForm project={projectModal === "new" ? null : projectModal} onSave={(form) => (projectModal === "new" ? addProject(form) : updateProject(form))} onCancel={() => setProjectModal(null)} isMobile={false} />}
      </Modal>
    </div>
  );
}