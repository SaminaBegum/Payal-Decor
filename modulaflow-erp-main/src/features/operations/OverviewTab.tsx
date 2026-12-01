import { useMemo } from "react";
import { formatDateDisplay, type OperationTask } from "./types";
import { PriorityBadge, StatusBadge } from "./ui";

interface Props {
  tasks: OperationTask[]; // already limited to what the user may see
  isAdmin: boolean;
  sessionName: string;
  onView: (task: OperationTask) => void;
}

export function OverviewTab({ tasks, isAdmin, sessionName, onView }: Props) {
  const stats = useMemo(() => {
    const count = (fn: (t: OperationTask) => boolean) => tasks.filter(fn).length;
    return {
      total: tasks.length,
      inProgress: count((t) => t.status === "In Progress"),
      completed: count((t) => t.status === "Completed"),
      notStarted: count((t) => t.status === "Not Started" || t.status === "Pending"),
      issues: count((t) => t.status === "On Hold" || t.status === "Blocked"),
      urgent: count(
        (t) =>
          t.status !== "Completed" &&
          (t.priority === "Critical" || t.priority === "Urgent" || t.priority === "High")
      ),
    };
  }, [tasks]);

  const kpis = [
    { label: isAdmin ? "Total tasks" : `${sessionName}'s tasks`, value: stats.total, color: "text-foreground" },
    { label: "In progress", value: stats.inProgress, color: "text-blue-700" },
    { label: "Completed", value: stats.completed, color: "text-green-700" },
    { label: "Not started", value: stats.notStarted, color: "text-foreground/80" },
    { label: "On hold / blocked", value: stats.issues, color: "text-amber-700" },
    { label: "Open critical & high", value: stats.urgent, color: "text-red-700" },
  ];

  const percentDone = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

  const attention = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== "Completed" &&
            (t.status === "Blocked" ||
              t.status === "On Hold" ||
              t.priority === "Critical" ||
              t.priority === "Urgent")
        )
        .sort((a, b) => (a.targetDate || "9999").localeCompare(b.targetDate || "9999"))
        .slice(0, 6),
    [tasks]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="truncate text-[11px] font-medium text-muted-foreground">{k.label}</p>
            <p className={`text-xl font-bold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card px-4 py-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground/80">Overall completion</span>
          <span className="font-semibold text-foreground">{percentDone}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-green-500 transition-all"
            style={{ width: `${percentDone}%` }}
          />
        </div>
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Needs attention</h2>
          <p className="text-xs text-muted-foreground">
            Blocked, on hold or critical tasks, earliest due date first
          </p>
        </div>
        {attention.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Nothing needs attention right now.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {attention.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onView(t)}
                  className="flex w-full flex-col gap-1.5 px-4 py-3 text-left hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3"
                >
                  <span className="font-mono text-xs font-bold text-foreground/80 sm:w-16">
                    {t.taskId}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                    {t.taskActivity}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                    <span className="text-xs text-muted-foreground">{formatDateDisplay(t.targetDate)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
