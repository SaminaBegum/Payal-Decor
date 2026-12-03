import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  TrendingUp,
  Users,
  Clock,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ManagerShell } from "@/components/erp/ManagerShell";
import { api, errorText } from "@/features/operations/api";
import { getCurrentUser } from "@/lib/auth";

type ManagerTask = {
  id: string;
  taskId: string;
  taskActivity: string;
  workstream: string;
  employee: string;
  priority: string;
  status: string;
  targetDate: string | null;
  updatedAt?: string;
};

type TeamMember = {
  id: string;
  full_name: string;
  email: string;
  designation?: string;
  department: string;
};

type ProgressEntry = {
  id: string;
  full_name: string;
  progress_date: string;
  work_summary: string;
  completed_work?: string | null;
  pending_work?: string | null;
  blockers?: string | null;
  hours_worked?: number | null;
};

const STATUS_ORDER = [
  "In Progress",
  "Not Started",
  "Completed",
  "Pending",
  "Under Review",
  "On Hold",
  "Blocked",
];

function formatDate(value?: string | null) {
  if (!value) return "--";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: typeof Users;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="rounded-xl bg-primary/10 p-3 text-primary">
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

export default function ManagerDashboard() {
  const user = getCurrentUser();

  const [tasks, setTasks] = useState<ManagerTask[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [department, setDepartment] = useState(user?.department || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [taskData, teamData, progressData] = await Promise.all([
        api("/manager/operations"),
        api("/manager/team"),
        api("/manager/progress"),
      ]);

      setTasks(taskData.tasks || []);
      setTeam(teamData.employees || []);
      setProgress(progressData.progress || []);
      setDepartment(
        taskData.department || teamData.department ||
        progressData.department || user?.department || ""
      );
    } catch (err) {
      setError(errorText(err, "Unable to load the Manager dashboard."));
    } finally {
      setLoading(false);
    }
  }, [user?.department]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const countStatus = (status: string) =>
    tasks.filter(
      (task) => task.status?.toLowerCase() === status.toLowerCase()
    ).length;

  const completedTasks = countStatus("Completed");
  const inProgressTasks = countStatus("In Progress");
  const blockedTasks = countStatus("Blocked") + countStatus("On Hold");

  const statusCounts = STATUS_ORDER
    .map((status) => ({
      status,
      count: countStatus(status),
    }))
    .filter((item) => item.count > 0);

  return (
    <ManagerShell title="Department Dashboard">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-primary/80 p-6 text-primary-foreground shadow-sm sm:p-8">
          <div className="relative z-10">
            <p className="text-sm text-primary-foreground/75">
              Manager Workspace
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Welcome back, {user?.name || "Manager"}!
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-primary-foreground/80">
              Monitor your department's team, task assignments and daily progress.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs">
                {department || "Department not assigned"}
              </span>
              <span className="rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs">
                Manager Portal
              </span>
            </div>
          </div>
          <TrendingUp className="absolute -bottom-8 -right-5 size-44 text-primary-foreground/10" />
        </section>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex-1">{error}</div>
            <button
              type="button"
              onClick={loadDashboard}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Team Members"
            value={loading ? 0 : team.length}
            description="Active employees in your department"
            icon={Users}
          />
          <StatCard
            title="Total Tasks"
            value={loading ? 0 : tasks.length}
            description="Tasks assigned to your department"
            icon={ClipboardList}
          />
          <StatCard
            title="Completed Tasks"
            value={loading ? 0 : completedTasks}
            description="Tasks marked as completed"
            icon={CheckCircle2}
          />
          <StatCard
            title="In Progress"
            value={loading ? 0 : inProgressTasks}
            description="Tasks currently being worked on"
            icon={Clock}
          />
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Task Status Overview</h3>
                <p className="text-sm text-muted-foreground">
                  Current department task distribution
                </p>
              </div>
              <ClipboardList className="size-5 text-primary" />
            </div>

            {loading ? (
              <p className="mt-6 text-sm text-muted-foreground">Loading tasks...</p>
            ) : statusCounts.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No department tasks found.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {statusCounts.map((item) => (
                  <div key={item.status}>
                    <div className="mb-2 flex justify-between text-sm">
                      <span>{item.status}</span>
                      <span className="font-semibold tabular-nums">{item.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${tasks.length ? (item.count / tasks.length) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && blockedTasks > 0 && (
              <p className="mt-5 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
                {blockedTasks} task(s) are blocked or on hold and may need attention.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Department Team</h3>
                <p className="text-sm text-muted-foreground">
                  Active employees assigned to your department
                </p>
              </div>
              <Users className="size-5 text-primary" />
            </div>

            {loading ? (
              <p className="mt-6 text-sm text-muted-foreground">Loading team...</p>
            ) : team.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No active team members found.
              </p>
            ) : (
              <div className="mt-5 divide-y divide-border">
                {team.slice(0, 5).map((member) => (
                  <div key={member.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{member.full_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.designation || member.email}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-600">
                      Active
                    </span>
                  </div>
                ))}
                {team.length > 5 && (
                  <p className="pt-3 text-xs text-muted-foreground">
                    And {team.length - 5} more team member(s)
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Recent Team Progress</h3>
              <p className="text-sm text-muted-foreground">
                Latest progress updates submitted by your department
              </p>
            </div>
            <TrendingUp className="size-5 text-primary" />
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-muted-foreground">Loading progress...</p>
          ) : progress.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No team progress reports available yet.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {progress.slice(0, 6).map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{item.full_name}</p>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(item.progress_date)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm">{item.work_summary}</p>
                  {item.completed_work && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Completed: </span>
                      {item.completed_work}
                    </p>
                  )}
                  {item.pending_work && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Pending: </span>
                      {item.pending_work}
                    </p>
                  )}
                  {item.blockers && (
                    <p className="mt-2 text-xs text-amber-600">
                      <span className="font-semibold">Blocker: </span>
                      {item.blockers}
                    </p>
                  )}
                  {item.hours_worked != null && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Hours worked: {item.hours_worked}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/manager-tasks"
            className="flex items-center justify-between rounded-xl border border-border bg-card p-5 transition hover:border-primary/40 hover:bg-muted/40"
          >
            <div>
              <p className="font-semibold">Manage Team Tasks</p>
              <p className="mt-1 text-sm text-muted-foreground">
                View and manage department task assignments
              </p>
            </div>
            <ArrowRight className="size-5 text-primary" />
          </Link>
          <Link
            to="/manager-team"
            className="flex items-center justify-between rounded-xl border border-border bg-card p-5 transition hover:border-primary/40 hover:bg-muted/40"
          >
            <div>
              <p className="font-semibold">View Team</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Review your department's active employees
              </p>
            </div>
            <ArrowRight className="size-5 text-primary" />
          </Link>
        </section>
      </div>
    </ManagerShell>
  );
}
