import { useMemo, useState } from "react";
import {
  Calendar,
  CheckSquare,
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { exportTasksCSV } from "./csv";
import {
  formatDateDisplay,
  inputClass,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  WORKSTREAM_OPTIONS,
  type OperationTask,
  type TaskStatus,
} from "./types";
import { PriorityBadge, workstreamColor } from "./ui";

interface Props {
  tasks: OperationTask[]; // already limited to what the user may see
  loading: boolean;
  isAdmin: boolean;
  sessionName: string;
  onRefresh: () => void;
  onCreate: () => void;
  onImport: () => void;
  onView: (t: OperationTask) => void;
  onEdit: (t: OperationTask) => void;
  onDelete: (t: OperationTask) => void;
  onStatusChange: (t: OperationTask, s: TaskStatus) => void;
}

const iconBtn =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-input bg-card p-2 text-muted-foreground hover:bg-muted/50 disabled:opacity-50";

export function TasksTab({
  tasks,
  loading,
  isAdmin,
  sessionName,
  onRefresh,
  onCreate,
  onImport,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
}: Props) {
  const [search, setSearch] = useState("");
  const [workstream, setWorkstream] = useState("All");
  const [status, setStatus] = useState("All");
  const [priority, setPriority] = useState("All");
  const [showFilters, setShowFilters] = useState(false);

  const activeFilters = [workstream, status, priority].filter((v) => v !== "All").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchSearch =
        !q ||
        [
          t.taskId,
          t.workstream,
          t.taskActivity,
          t.employee,
          t.primaryResponsible,
          t.supportingRole,
          t.expectedDeliverable,
          t.remarks,
        ].some((v) => String(v || "").toLowerCase().includes(q));
      return (
        matchSearch &&
        (workstream === "All" || t.workstream === workstream) &&
        (status === "All" || t.status === status) &&
        (priority === "All" || t.priority === priority)
      );
    });
  }, [tasks, search, workstream, status, priority]);

  const reset = () => {
    setSearch("");
    setWorkstream("All");
    setStatus("All");
    setPriority("All");
  };

  const handleExport = () => {
    if (filtered.length === 0) return;
    exportTasksCSV(filtered, isAdmin ? "admin_all" : sessionName.toLowerCase());
  };

  const statusSelect = (t: OperationTask, className: string) => (
    <select
      aria-label={`Status of ${t.taskId}`}
      value={t.status}
      onChange={(e) => onStatusChange(t, e.target.value as TaskStatus)}
      className={`rounded-md border border-border bg-card text-xs ${className}`}
    >
      {STATUS_OPTIONS.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );

  const rowActions = (t: OperationTask) => (
    <div className="flex justify-end gap-0.5">
      <button type="button" title="View" onClick={() => onView(t)} className="rounded p-2 text-muted-foreground hover:bg-muted">
        <Eye className="h-4 w-4" />
      </button>
      <button type="button" title="Edit" onClick={() => onEdit(t)} className="rounded p-2 text-primary hover:bg-primary/10">
        <Pencil className="h-4 w-4" />
      </button>
      <button type="button" title="Delete" onClick={() => onDelete(t)} className="rounded p-2 text-red-600 hover:bg-red-50">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-40">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            title="Filters"
            className="relative hidden shrink-0 items-center justify-center rounded-lg border border-input bg-card p-2 text-muted-foreground hover:bg-muted/50 max-sm:inline-flex"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFilters > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
                {activeFilters}
              </span>
            )}
          </button>

          <button type="button" title="Refresh" onClick={onRefresh} className={iconBtn}>
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" title="Export CSV" onClick={handleExport} disabled={filtered.length === 0} className={iconBtn}>
            <Download className="h-4 w-4" />
          </button>
          <button type="button" title="Import CSV" onClick={onImport} className={iconBtn}>
            <Upload className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create task
          </button>
        </div>

        {/* Filters: collapsible on phones, always visible from sm */}
        <div className={`${showFilters ? "grid" : "hidden"} grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center`}>
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} sm:w-auto`}>
            <option value="All">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value)} className={`${inputClass} sm:w-auto`}>
            <option value="All">All priorities</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select aria-label="Filter by workstream" value={workstream} onChange={(e) => setWorkstream(e.target.value)} className={`${inputClass} sm:w-auto`}>
            <option value="All">All workstreams</option>
            {WORKSTREAM_OPTIONS.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
          {(search || activeFilters > 0) && (
            <button type="button" onClick={reset} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <RefreshCw className="mb-2 h-6 w-6 animate-spin text-primary" />
          Loading tasks...
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-border bg-card p-12 text-center">
          <CheckSquare className="mb-2 h-10 w-10 text-gray-300" />
          <p className="text-base font-semibold text-foreground/80">No tasks found</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {tasks.length === 0
              ? "No tasks are assigned yet. Create the first one."
              : "No tasks match your search or filters."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">ID</th>
                    <th className="px-3 py-2.5">Task</th>
                    {isAdmin && <th className="px-3 py-2.5">Employee</th>}
                    <th className="px-3 py-2.5">Priority</th>
                    <th className="px-3 py-2.5">Due</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/40">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-bold text-foreground/80">{t.taskId}</td>
                      <td className="max-w-md px-3 py-2.5">
                        <p className="line-clamp-2 text-sm font-medium text-foreground">{t.taskActivity}</p>
                        <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${workstreamColor(t.workstream)}`}>
                          {t.workstream}
                        </span>
                      </td>
                      {isAdmin && <td className="whitespace-nowrap px-3 py-2.5 text-sm text-foreground/80">{t.employee}</td>}
                      <td className="px-3 py-2.5"><PriorityBadge priority={t.priority} /></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{formatDateDisplay(t.targetDate)}</td>
                      <td className="px-3 py-2.5">{statusSelect(t, "px-2 py-1")}</td>
                      <td className="px-3 py-2.5">{rowActions(t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="hidden space-y-2 max-md:block">
            {filtered.map((t) => (
              <div key={t.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-foreground/80">{t.taskId}</span>
                  <PriorityBadge priority={t.priority} />
                </div>
                <p className="mt-1.5 text-sm font-medium text-foreground">{t.taskActivity}</p>
                <span className={`mt-1.5 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${workstreamColor(t.workstream)}`}>
                  {t.workstream}
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {isAdmin && (
                    <span className="flex items-center gap-1"><User className="h-3 w-3" />{t.employee}</span>
                  )}
                  <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{formatDateDisplay(t.targetDate)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
                  {statusSelect(t, "px-2 py-1.5")}
                  {rowActions(t)}
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
          </p>
        </>
      )}
    </div>
  );
}
