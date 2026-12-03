import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  type OperationTask,
  type PriorityLevel,
  type TaskForm,
  type TaskStatus,
} from "./types";

const HEADERS = [
  "Task ID",
  "Workstream",
  "Task / Activity",
  "Priority",
  "Employee",
  "Primary Responsible Person",
  "Supporting Role",
  "Expected Deliverable",
  "Target Date",
  "Status",
  "Remarks / Blockers",
];

const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

function download(csv: string, filename: string) {
  // BOM keeps Excel from garbling non-ASCII characters.
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTasksCSV(tasks: OperationTask[], suffix: string) {
  const rows = tasks.map((t) =>
    [
      t.taskId,
      t.workstream,
      t.taskActivity,
      t.priority,
      t.employee,
      t.primaryResponsible,
      t.supportingRole,
      t.expectedDeliverable,
      t.targetDate,
      t.status,
      t.remarks,
    ]
      .map(q)
      .join(",")
  );
  download(
    [HEADERS.map(q).join(","), ...rows].join("\n"),
    `operations_tasks_${suffix}_${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function downloadImportTemplate() {
  const sample = [
    "PD-048",
    "Software & Operations",
    "Build live notifications for task updates",
    "High",
    "Disha",
    "Software Developer",
    "Project Manager",
    "Real-time task notification component",
    "2026-11-20",
    "In Progress",
    "Requires WebSocket or SSE",
  ];
  download(
    [HEADERS.map(q).join(","), sample.map(q).join(",")].join("\n"),
    "payal_decor_task_import_template.csv"
  );
}

function parseLine(line: string): string[] {
  const row: string[] = [];
  let inQuotes = false;
  let cur = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === "," && !inQuotes) {
      row.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  row.push(cur.trim());
  return row;
}

export function parseCSVString(csvText: string, defaultEmployee: string): TaskForm[] {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (lines.length < 2) return [];

  const header = parseLine(lines[0] ?? "").map((h) => h.toLowerCase());
  const find = (test: (h: string) => boolean) => header.findIndex(test);

  const idIdx = find((h) => h === "task id" || h === "id");
  const wsIdx = find((h) => h.includes("workstream"));
  const actIdx = find(
    (h) => h.includes("task / activity") || h === "task activity" || h === "activity"
  );
  const priIdx = find((h) => h.includes("priority"));
  const empIdx = find((h) => /employee|assignee|owner/.test(h));
  const prIdx = find((h) => /primary|responsible/.test(h));
  const srIdx = find((h) => /supporting/.test(h));
  const delIdx = find((h) => /deliverable/.test(h));
  const tdIdx = find((h) => /date|target/.test(h));
  const stIdx = find((h) => h.includes("status"));
  const remIdx = find((h) => /remark|blocker/.test(h));

  const get = (cols: string[], idx: number) => (idx !== -1 ? cols[idx] || "" : "");
  const out: TaskForm[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i] ?? "");
    const activity = get(cols, actIdx);
    if (!activity) continue;

    let taskId = get(cols, idIdx).toUpperCase();
    if (taskId && !taskId.startsWith("PD-")) taskId = `PD-${taskId}`;

    const pri = get(cols, priIdx);
    const st = get(cols, stIdx);

    out.push({
      taskId,
      workstream: get(cols, wsIdx) || "Software & Operations",
      taskActivity: activity,
      priority: (PRIORITY_OPTIONS.includes(pri as PriorityLevel)
        ? pri
        : "Medium") as PriorityLevel,
      employee: get(cols, empIdx) || defaultEmployee,
      primaryResponsible: get(cols, prIdx) || "Software Developer",
      supportingRole: get(cols, srIdx),
      expectedDeliverable: get(cols, delIdx),
      targetDate:
        get(cols, tdIdx).slice(0, 10) || new Date().toISOString().slice(0, 10),
      status: (STATUS_OPTIONS.includes(st as TaskStatus)
        ? st
        : "Not Started") as TaskStatus,
      remarks: get(cols, remIdx),
    });
  }
  return out;
}

export const downloadCSV = download;
