import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Flag,
  FolderKanban,
  Loader2,
  MapPin,
  RefreshCw,
  Ruler,
  Search,
  UserCheck,
} from "lucide-react";

import { EmployeeShell } from "@/components/erp/EmployeeShell";
import { getAuthToken, getCurrentUser } from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

type ProjectStatus = "In Progress" | "Pending" | "On Hold" | "Completed";

type EmployeeProject = {
  id: string;
  code: string;
  name: string;
  employeeId?: string | null;
  employeeName?: string;
  site?: string;
  siteLocation?: string;
  projectLead?: string;
  measuredArea?: string;
  targetDate: string | null;
  progress: number;
  status: ProjectStatus;
  notes?: string;
};

const STATUSES: ProjectStatus[] = [
  "In Progress",
  "Pending",
  "On Hold",
  "Completed",
];

function formatDate(value?: string | null) {
  if (!value) return "--";

  const dateValue = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
    ? new Date(
        Number(dateValue.slice(0, 4)),
        Number(dateValue.slice(5, 7)) - 1,
        Number(dateValue.slice(8, 10)),
      )
    : new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusStyle(status: string) {
  switch (status) {
    case "Completed":
      return "bg-emerald-500/10 text-emerald-600";
    case "In Progress":
      return "bg-blue-500/10 text-blue-600";
    case "On Hold":
      return "bg-red-500/10 text-red-600";
    case "Pending":
      return "bg-amber-500/10 text-amber-600";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function EmployeeProjectsPage() {
  const authUser = getCurrentUser();
  const [projects, setProjects] = useState<EmployeeProject[]>([]);
  const [assignedEmployeeName, setAssignedEmployeeName] = useState(
    authUser?.name || "",
  );
  const [loading, setLoading] = useState(true);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const apiRequest = useCallback(
    async (endpoint: string, options: RequestInit = {}) => {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...options.headers,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    [],
  );

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/employee-projects");
      setProjects(Array.isArray(data.projects) ? data.projects : []);
      if (data.employee?.name) {
        setAssignedEmployeeName(String(data.employee.name));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your projects.",
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const updateProjectStatus = async (
    project: EmployeeProject,
    newStatus: ProjectStatus,
  ) => {
    setBusyProjectId(project.id);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(
        `/employee-projects/${encodeURIComponent(project.id)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: newStatus }),
        },
      );

      setProjects((current) =>
        current.map((item) =>
          item.id === project.id
            ? data.project || { ...item, status: newStatus }
            : item,
        ),
      );

      setSuccess(
        data.message || `Project ${project.name} status updated to ${newStatus}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update project status.",
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      const matchesSearch =
        !query ||
        [
          project.code,
          project.name,
          project.employeeName,
          project.projectLead,
          project.site,
          project.siteLocation,
          project.measuredArea,
          project.notes,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === "All" || project.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  const completedCount = projects.filter(
    (project) => project.status === "Completed",
  ).length;

  const inProgressCount = projects.filter(
    (project) => project.status === "In Progress",
  ).length;

  const pendingCount = projects.filter(
    (project) => project.status === "Pending",
  ).length;

  const onHoldCount = projects.filter(
    (project) => project.status === "On Hold",
  ).length;

  return (
    <EmployeeShell title="My Projects">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              Employee Workspace / My Projects
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              My Assigned Projects
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {assignedEmployeeName
                ? `Showing projects assigned to ${assignedEmployeeName}.`
                : "View projects assigned to you and update project status."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadProjects()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw
              className={`size-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Total Projects</p>
            <p className="mt-2 text-2xl font-bold">{projects.length}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">In Progress</p>
            <p className="mt-2 text-2xl font-bold">{inProgressCount}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Pending / On Hold</p>
            <p className="mt-2 text-2xl font-bold">
              {pendingCount}{" "}
              <span className="font-normal text-muted-foreground">/</span>{" "}
              {onHoldCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pending: {pendingCount} · On Hold: {onHoldCount}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Completed</p>
            <p className="mt-2 text-2xl font-bold">{completedCount}</p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-600">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            {success}
          </div>
        )}

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <FolderKanban className="size-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Assigned Projects</h3>
              <p className="text-sm text-muted-foreground">
                {filteredProjects.length} of {projects.length} projects
              </p>
            </div>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search project code, name, lead, site or area..."
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <select
              aria-label="Filter by project status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="All">All Statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              Loading your projects...
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center">
              <FolderKanban className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="font-medium">
                {projects.length === 0
                  ? "No projects assigned to you yet."
                  : "No matching projects found."}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {projects.length === 0
                  ? "Projects assigned to your employee profile will appear here."
                  : "Try changing your search or status filter."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredProjects.map((project) => {
                const progress = Math.min(
                  100,
                  Math.max(0, Number(project.progress ?? 0)),
                );
                const siteDisplay = project.site || project.siteLocation || "--";

                return (
                  <article
                    key={project.id}
                    className="rounded-xl border border-border p-4 sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-primary">
                            {project.code}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(project.status)}`}
                          >
                            {project.status}
                          </span>
                          <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                            {progress}% Complete
                          </span>
                        </div>

                        <h4 className="mt-3 font-semibold">{project.name}</h4>

                        <div className="mt-2.5 max-w-md">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <UserCheck className="size-3.5" />
                            Assigned: {project.employeeName || assignedEmployeeName || "--"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Flag className="size-3.5" />
                            Lead: {project.projectLead || "--"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="size-3.5" />
                            Site: {siteDisplay}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Ruler className="size-3.5" />
                            Area: {project.measuredArea || "--"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="size-3.5" />
                            Target: {formatDate(project.targetDate)}
                          </span>
                        </div>

                        {project.notes && (
                          <p className="mt-3 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">
                              Notes:
                            </span>{" "}
                            {project.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 lg:min-w-48 lg:justify-end">
                        {busyProjectId === project.id && (
                          <Loader2 className="size-4 animate-spin text-primary" />
                        )}

                        <select
                          aria-label={`Update status for ${project.name}`}
                          value={project.status}
                          disabled={busyProjectId === project.id}
                          onChange={(event) =>
                            void updateProjectStatus(
                              project,
                              event.target.value as ProjectStatus,
                            )
                          }
                          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm disabled:opacity-50"
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </EmployeeShell>
  );
}
