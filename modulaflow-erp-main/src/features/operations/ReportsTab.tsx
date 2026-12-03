import { useEffect, useMemo, useState } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";
import { api, errorText } from "./api";
import { downloadCSV } from "./csv";
import { inputClass, sameEmployee, type Employee, type OperationTask } from "./types";

/**
 * Evaluation weights (edit freely).
 * Task score    = completion rate x 60 + on-time rate x 40
 * Overall score = task score x W_TASK + attendance score x W_ATT
 * Attendance score = present days / working days (admin data only)
 */
const W_TASK = 0.7;
const W_ATT = 0.3;

interface Props {
  tasks: OperationTask[]; // admin: all tasks, employee: own tasks
  employees: Employee[]; // admin only
  isAdmin: boolean;
  sessionName: string;
}

interface AttDay {
  date: string;
  status: string; // Present | Late | Absent
  checkIn: string | null;
  checkOut: string | null;
  minutes: number;
}

interface AttSummary {
  workingDays: number | null; // null when the server does not provide it (employee view)
  present: number;
  late: number;
  absent: number;
  minutes: number;
  days: AttDay[];
}

type Cell = string | number;

interface ReportData {
  title: string;
  subtitle: string;
  stats: [string, Cell][];
  sections: { heading: string; headers: string[]; rows: Cell[][] }[];
  notes: string[];
}

/* ------------------------------ helpers ------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");
const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Date-only strings pass through; timestamps become the viewer's local date. */
function toLocalDate(v: unknown) {
  const s = String(v ?? "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(d.getTime()) ? "" : isoLocal(d);
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const fmtDate = (v: string) =>
  v ? new Date(`${v}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const fmtTime = (v: string | null) =>
  v
    ? new Date(v).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })
    : "—";
const fmtMins = (m: number) => `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
const istHM = (v: string) =>
  new Date(v).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour12: false, hour: "2-digit", minute: "2-digit" });

/* ------------------------------ attendance ------------------------------ */

function fromAdmin(e: any): AttSummary {
  return {
    workingDays: Number(e.workingDays || 0),
    present: Number(e.presentDays || 0),
    late: Number(e.lateArrivals || 0),
    absent: Number(e.absentDays || 0),
    minutes: Number(e.totalWorkingMinutes || 0),
    days: (e.attendance || [])
      .map((d: any) => ({
        date: toLocalDate(d.date),
        status: String(d.status || ""),
        checkIn: d.checkIn || null,
        checkOut: d.checkOut || null,
        minutes: Number(d.workingMinutes || 0),
      }))
      .sort((a: AttDay, b: AttDay) => a.date.localeCompare(b.date)),
  };
}

function fromSelf(rows: any[], month: string, today: string): AttSummary {
  const days: AttDay[] = rows
    .map((r) => {
      const date = toLocalDate(r.attendance_date);
      const cin: string | null = r.check_in_at || null;
      const cout: string | null = r.check_out_at || null;
      const late = cin ? istHM(cin) > "09:30" : false;
      const minutes = cin
        ? cout
          ? Math.max(0, Math.round((Date.parse(cout) - Date.parse(cin)) / 60000))
          : date === today
            ? Math.max(0, Math.round((Date.now() - Date.parse(cin)) / 60000))
            : 0
        : 0;
      return {
        date,
        status: r.status === "Absent" ? "Absent" : late ? "Late" : "Present",
        checkIn: cin,
        checkOut: cout,
        minutes,
      };
    })
    .filter((d) => d.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    workingDays: null,
    present: days.filter((d) => d.status !== "Absent").length,
    late: days.filter((d) => d.status === "Late").length,
    absent: days.filter((d) => d.status === "Absent").length,
    minutes: days.reduce((t, d) => t + d.minutes, 0),
    days,
  };
}

/* ------------------------------ task evaluation ------------------------------ */

function evaluateTasks(list: OperationTask[], today: string) {
  const done = list.filter((t) => t.status === "Completed");
  const lateDone = done.filter((t) => {
    const c = toLocalDate(t.updatedAt);
    return t.targetDate && c && c > t.targetDate;
  });
  const onTime = done.length - lateDone.length;
  const high = list.filter((t) => ["Critical", "Urgent", "High"].includes(t.priority));
  const highDone = high.filter((t) => t.status === "Completed").length;
  const rate = list.length ? done.length / list.length : 0;
  const onTimeRate = done.length ? onTime / done.length : 0;
  const avgDelay = lateDone.length
    ? Math.round(lateDone.reduce((s, t) => s + daysBetween(t.targetDate, toLocalDate(t.updatedAt)), 0) / lateDone.length)
    : 0;
  return {
    total: list.length,
    done: done.length,
    inProgress: list.filter((t) => t.status === "In Progress").length,
    issues: list.filter((t) => t.status === "Blocked" || t.status === "On Hold").length,
    overdue: list.filter((t) => t.status !== "Completed" && t.targetDate && t.targetDate < today).length,
    onTime,
    late: lateDone.length,
    rate: Math.round(rate * 100),
    onTimeRate: Math.round(onTimeRate * 100),
    highRate: high.length ? Math.round((highDone / high.length) * 100) : null,
    avgDelay,
    score: list.length ? Math.round(rate * 60 + onTimeRate * 40) : null,
  };
}

function taskResult(t: OperationTask, today: string) {
  if (t.status === "Completed") {
    const c = toLocalDate(t.updatedAt);
    if (t.targetDate && c && c > t.targetDate) return `Late by ${daysBetween(t.targetDate, c)}d`;
    return "On time";
  }
  if (t.targetDate && t.targetDate < today) return `Overdue ${daysBetween(t.targetDate, today)}d`;
  return "Open";
}

function overallScore(taskScore: number | null, att: AttSummary | null) {
  const attScore =
    att && att.workingDays ? Math.min(100, Math.round((att.present / att.workingDays) * 100)) : null;
  if (taskScore !== null && attScore !== null) return Math.round(taskScore * W_TASK + attScore * W_ATT);
  return taskScore ?? attScore;
}

const rating = (s: number | null) =>
  s === null ? "—" : s >= 85 ? "Excellent" : s >= 70 ? "Good" : s >= 50 ? "Needs improvement" : "Poor";

/* ------------------------------ export ------------------------------ */

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

function toCSV(r: ReportData) {
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines: string[] = [q(r.title), q(r.subtitle), ""];
  r.stats.forEach(([k, v]) => lines.push([q(k), q(v)].join(",")));
  r.sections.forEach((s) => {
    lines.push("", q(s.heading), s.headers.map(q).join(","));
    s.rows.forEach((row) => lines.push(row.map(q).join(",")));
  });
  if (r.notes.length) lines.push("", ...r.notes.map(q));
  return lines.join("\n");
}

function printReport(r: ReportData) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups to print the report.");
    return;
  }
  const table = (s: ReportData["sections"][number]) =>
    `<h2>${esc(s.heading)}</h2><table><thead><tr>${s.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${
      s.rows.length
        ? s.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${s.headers.length}">No records</td></tr>`
    }</tbody></table>`;
  w.document.write(`<!doctype html><html><head><title>${esc(r.title)}</title><style>
    body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#111;margin:24px}
    h1{font-size:20px;margin:0}p{color:#555;margin:4px 0 16px;font-size:13px}
    h2{font-size:15px;margin:22px 0 8px}
    .stats{display:flex;flex-wrap:wrap;gap:8px}.stat{border:1px solid #ddd;border-radius:6px;padding:8px 12px;min-width:110px}
    .stat b{display:block;font-size:18px}.stat span{font-size:11px;color:#666}
    table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}
    th{background:#f3f3f3}.note{font-size:11px;color:#666;margin-top:6px}
  </style></head><body><h1>${esc(r.title)}</h1><p>${esc(r.subtitle)}</p>
  <div class="stats">${r.stats.map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join("")}</div>
  ${r.sections.map(table).join("")}
  ${r.notes.map((n) => `<div class="note">${esc(n)}</div>`).join("")}</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

/* ------------------------------ component ------------------------------ */

export function ReportsTab({ tasks, employees, isAdmin, sessionName }: Props) {
  const today = isoLocal(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [empId, setEmpId] = useState("all");
  const [adminAtt, setAdminAtt] = useState<any[]>([]);
  const [selfRows, setSelfRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);

  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

  const loadAttendance = async () => {
    if (!validMonth) return;
    setLoading(true);
    setAttError(null);
    try {
      if (isAdmin) {
        const data = await api(`/admin/attendance/monthly?month=${month}`);
        setAdminAtt(Array.isArray(data.employees) ? data.employees : []);
      } else {
        const data = await api("/attendance/history");
        setSelfRows(Array.isArray(data.attendance) ? data.attendance : []);
      }
    } catch (e) {
      setAdminAtt([]);
      setSelfRows([]);
      setAttError(errorText(e, "Attendance data could not be loaded."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, isAdmin]);

  const selected = isAdmin && empId !== "all" ? employees.find((e) => e.id === empId) : undefined;
  const allMode = isAdmin && !selected;

  const report = useMemo<ReportData>(() => {
    const monthTasks = tasks.filter((t) => t.targetDate.startsWith(month));
    const [y, m] = month.split("-").map(Number);
    const period = new Date(y ?? 2000, (m ?? 1) - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const attOk = !attError;
    const notes = [
      `Task score = completion rate x 60 + on-time rate x 40. Overall = ${Math.round(W_TASK * 100)}% tasks + ${Math.round(W_ATT * 100)}% attendance (when available).`,
      "Tasks are counted by target date. A task counts as late if it was completed (last updated) after its target date.",
      "Rating: 85+ Excellent, 70+ Good, 50+ Needs improvement, below 50 Poor.",
    ];

    /* ---- all employees ---- */
    if (allMode) {
      const rows = employees
        .filter((e) => e.status === "Active")
        .map((e) => {
          const ev = evaluateTasks(monthTasks.filter((t) => sameEmployee(t.employee, e.name)), today);
          const raw = adminAtt.find((x) => String(x.employeeId) === e.id);
          const att = attOk && raw ? fromAdmin(raw) : null;
          const overall = overallScore(ev.score, att);
          return { e, ev, att, overall };
        })
        .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));

      const all = evaluateTasks(monthTasks, today);
      return {
        title: "Employee performance report",
        subtitle: `Month: ${period}`,
        stats: [
          ["Tasks due", all.total],
          ["Completed", all.done],
          ["Completion rate", `${all.rate}%`],
          ["On-time rate", `${all.onTimeRate}%`],
          ["Overdue (open)", all.overdue],
        ],
        sections: [
          {
            heading: "Ranking by overall score",
            headers: ["Employee", "Designation", "Tasks", "Done", "On time", "Overdue", "Task score",
              ...(attOk ? ["Present", "Absent", "Late", "Hours"] : []), "Overall", "Rating"],
            rows: rows.map(({ e, ev, att, overall }) => [
              e.name, e.role || "—", ev.total, ev.done, ev.onTime, ev.overdue, ev.score ?? "—",
              ...(attOk ? [att ? att.present : "—", att ? att.absent : "—", att ? att.late : "—", att ? fmtMins(att.minutes) : "—"] : []),
              overall ?? "—", rating(overall),
            ]),
          },
        ],
        notes,
      };
    }

    /* ---- single employee ---- */
    const name = selected ? selected.name : sessionName;
    const mine = selected ? monthTasks.filter((t) => sameEmployee(t.employee, selected.name)) : monthTasks;
    const ev = evaluateTasks(mine, today);

    let att: AttSummary | null = null;
    if (attOk) {
      if (selected) {
        const raw = adminAtt.find((x) => String(x.employeeId) === selected.id);
        att = raw ? fromAdmin(raw) : null;
      } else if (!isAdmin) {
        att = fromSelf(selfRows, month, today);
      }
    }
    const overall = overallScore(ev.score, att);

    const stats: [string, Cell][] = [
      ["Tasks due", ev.total],
      ["Completed", ev.done],
      ["On time", ev.onTime],
      ["Completed late", ev.late],
      ["Overdue (open)", ev.overdue],
      ["Blocked / on hold", ev.issues],
      ["Completion rate", `${ev.rate}%`],
      ["On-time rate", `${ev.onTimeRate}%`],
      ["High-priority done", ev.highRate === null ? "—" : `${ev.highRate}%`],
      ["Avg delay (late tasks)", ev.late ? `${ev.avgDelay}d` : "—"],
      ["Task score", ev.score ?? "—"],
    ];
    if (att) {
      stats.push(["Days present", att.present], ["Late arrivals", att.late]);
      if (att.workingDays !== null) stats.push(["Absent days", att.absent], ["Working days", att.workingDays]);
      stats.push(["Hours worked", fmtMins(att.minutes)]);
    }
    stats.push(["Overall score", overall ?? "—"], ["Rating", rating(overall)]);

    const sections: ReportData["sections"] = [
      {
        heading: "Tasks",
        headers: ["ID", "Task", "Priority", "Due", "Status", "Result"],
        rows: mine
          .slice()
          .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
          .map((t) => [t.taskId, t.taskActivity, t.priority, fmtDate(t.targetDate), t.status, taskResult(t, today)]),
      },
    ];
    if (att) {
      sections.push({
        heading: "Attendance log",
        headers: ["Date", "Status", "Check in", "Check out", "Hours"],
        rows: att.days.map((d) => [fmtDate(d.date), d.status, fmtTime(d.checkIn), fmtTime(d.checkOut), fmtMins(d.minutes)]),
      });
    }

    const extra = !isAdmin
      ? ["Attendance for employees shows recorded days from your latest 30 records. Absent days are not calculated in this view."]
      : [];

    return { title: `Report: ${name}`, subtitle: `Month: ${period}`, stats, sections, notes: [...notes, ...extra] };
  }, [tasks, employees, adminAtt, selfRows, attError, month, allMode, selected, isAdmin, sessionName, today]);

  const fileName = `report_${(selected?.name || (isAdmin ? "all_employees" : sessionName)).toLowerCase().replace(/\s+/g, "_")}_${month}.csv`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        {isAdmin && (
          <div className="min-w-[180px] flex-1 basis-48">
            <label className="mb-1 block text-xs font-semibold text-foreground/80">Employee</label>
            <select className={inputClass} value={empId} onChange={(e) => setEmpId(e.target.value)}>
              <option value="all">All employees (ranking)</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.status === "Inactive" ? " (inactive)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-semibold text-foreground/80">Month</label>
          <input type="month" className={inputClass} value={month} max={today.slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <button type="button" title="Reload attendance" onClick={() => void loadAttendance()} disabled={!validMonth || loading}
          className="inline-flex items-center rounded-lg border border-input bg-card p-2 text-muted-foreground hover:bg-muted/50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
        <button type="button" disabled={!validMonth} onClick={() => downloadCSV(toCSV(report), fileName)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted/50 disabled:opacity-50">
          <Download className="h-4 w-4" /> CSV
        </button>
        <button type="button" disabled={!validMonth} onClick={() => printReport(report)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
          <Printer className="h-4 w-4" /> Print / PDF
        </button>
      </div>

      {attError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Attendance is not included: {attError} The task evaluation below is complete.
        </div>
      )}

      <section className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold text-foreground">{report.title}</h2>
          <p className="text-xs text-muted-foreground">{report.subtitle}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3 lg:grid-cols-6">
          {report.stats.map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border px-3 py-2">
              <p className="truncate text-[11px] text-muted-foreground">{k}</p>
              <p className="text-xl font-bold text-foreground">{v}</p>
            </div>
          ))}
        </div>

        {report.sections.map((s) => (
          <div key={s.heading} className="border-t border-border">
            <h3 className="px-4 pt-3 text-sm font-semibold text-foreground">
              {s.heading} <span className="font-normal text-muted-foreground">({s.rows.length})</span>
            </h3>
            <div className="overflow-x-auto p-4 pt-2">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs font-semibold text-muted-foreground">
                  <tr className="border-b border-border">
                    {s.headers.map((h) => (
                      <th key={h} className="whitespace-nowrap px-2 py-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {s.rows.length === 0 ? (
                    <tr>
                      <td colSpan={s.headers.length} className="px-2 py-6 text-center text-muted-foreground">
                        No records for this month.
                      </td>
                    </tr>
                  ) : (
                    s.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((c, j) => (
                          <td key={j} className="px-2 py-2 align-top text-foreground/80">{c}</td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        <div className="space-y-1 border-t border-border px-4 py-3">
          {report.notes.map((n) => (
            <p key={n} className="text-[11px] text-muted-foreground">{n}</p>
          ))}
        </div>
      </section>
    </div>
  );
}