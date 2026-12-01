import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  Ruler,
  Save,
  Search,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";

import { EmployeeShell } from "@/components/erp/EmployeeShell";
import { getAuthToken, getCurrentUser } from "@/lib/auth";

const API_BASE = (
  import.meta.env["VITE_API_URL"] || "http://localhost:5000/api"
).replace(/\/+$/, "");

type ProjectStage =
  | "Site Visit"
  | "Design & BOM"
  | "Production"
  | "Dispatch"
  | "Installation"
  | "Completed";

type ProjectStatus = "In Progress" | "Pending" | "On Hold" | "Completed";
type ProjectPriority = "High" | "Medium" | "Low";

interface ProjectDeliverable {
  id: string;
  item: string;
  specs: string;
  quantity: string;
  done: boolean;
}

interface ProjectUpdateNote {
  id: string;
  author: string;
  timestamp: string;
  note: string;
}

interface EmployeeProject {
  id: string;
  code: string;
  name: string;
  clientName: string;
  siteLocation: string;
  measuredArea: string;
  myRole: string;
  projectLead: string;
  stage: ProjectStage;
  status: ProjectStatus;
  priority: ProjectPriority;
  progress: number;
  startDate: string | null;
  targetDate: string | null;
  nextMilestone: string;
  summary: string;
  deliverables: ProjectDeliverable[];
  updates: ProjectUpdateNote[];
}

const STATUSES: ProjectStatus[] = [
  "In Progress",
  "Pending",
  "On Hold",
  "Completed",
];

const STAGE_ORDER: ProjectStage[] = [
  "Site Visit",
  "Design & BOM",
  "Production",
  "Dispatch",
  "Installation",
  "Completed",
];

const STATUS_BADGE: Record<ProjectStatus, string> = {
  "In Progress": "bg-blue-50 text-blue-700 border-blue-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  "On Hold": "bg-rose-50 text-rose-700 border-rose-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const PRIORITY_BADGE: Record<ProjectPriority, string> = {
  High: "bg-red-50 text-red-700 border-red-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-slate-100 text-slate-600 border-slate-200",
};

function formatDate(value?: string | null) {
  if (!value) return "--";
  const str = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str)
    ? new Date(
        Number(str.slice(0, 4)),
        Number(str.slice(5, 7)) - 1,
        Number(str.slice(8, 10)),
      )
    : new Date(str);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function EmployeeProjectsPage() {
  const user = getCurrentUser();
  const employeeName = user?.name || "Employee";

  const [projects, setProjects] = useState<EmployeeProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ProjectStatus>("All");
  const [priorityFilter, setPriorityFilter] = useState<"All" | ProjectPriority>(
    "All",
  );
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );

  // Modal editing state for status/stage/milestone
  const [modalStatus, setModalStatus] = useState<ProjectStatus>("In Progress");
  const [modalStage, setModalStage] = useState<ProjectStage>("Site Visit");
  const [modalMilestone, setModalMilestone] = useState("");
  const [newNote, setNewNote] = useState("");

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
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your assigned projects.",
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  useEffect(() => {
    if (selectedProject) {
      setModalStatus(selectedProject.status);
      setModalStage(selectedProject.stage);
      setModalMilestone(selectedProject.nextMilestone || "");
    }
  }, [selectedProject]);

  const replaceProjectInState = (updated: EmployeeProject) => {
    setProjects((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  };

  const handleStatusChange = async (
    project: EmployeeProject,
    nextStatus: ProjectStatus,
    overrides?: { stage?: ProjectStage; nextMilestone?: string },
  ) => {
    setBusyProjectId(project.id);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(
        `/employee-projects/${encodeURIComponent(project.id)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: nextStatus,
            ...(overrides?.stage ? { stage: overrides.stage } : {}),
            ...(overrides?.nextMilestone !== undefined
              ? { nextMilestone: overrides.nextMilestone }
              : {}),
          }),
        },
      );

      if (data.project) {
        replaceProjectInState(data.project);
      }
      setSuccess(
        data.message || `Project ${project.code} updated to ${nextStatus}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update project status.",
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleSaveModalStatus = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProject) return;

    await handleStatusChange(selectedProject, modalStatus, {
      stage: modalStage,
      nextMilestone: modalMilestone,
    });
  };

  const handleToggleDeliverable = async (
    project: EmployeeProject,
    deliverableId: string,
  ) => {
    setBusyProjectId(project.id);
    setError("");
    setSuccess("");

    const updatedDeliverables = project.deliverables.map((d) =>
      d.id === deliverableId ? { ...d, done: !d.done } : d,
    );

    try {
      const data = await apiRequest(
        `/employee-projects/${encodeURIComponent(project.id)}/deliverables`,
        {
          method: "PATCH",
          body: JSON.stringify({ deliverables: updatedDeliverables }),
        },
      );

      if (data.project) {
        replaceProjectInState(data.project);
      }
      setSuccess(data.message || "Deliverables updated in database.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update deliverables.",
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleAddNote = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProject || !newNote.trim()) return;

    setSavingNote(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(
        `/employee-projects/${encodeURIComponent(selectedProject.id)}/notes`,
        {
          method: "POST",
          body: JSON.stringify({ note: newNote.trim() }),
        },
      );

      if (data.project) {
        replaceProjectInState(data.project);
      }
      setNewNote("");
      setSuccess(data.message || "Field update note saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post note.");
    } finally {
      setSavingNote(false);
    }
  };

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      if (statusFilter !== "All" && project.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "All" && project.priority !== priorityFilter) {
        return false;
      }
      if (!query) return true;

      return [
        project.code,
        project.name,
        project.clientName,
        project.siteLocation,
        project.myRole,
        project.projectLead,
        project.stage,
        project.status,
      ]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(query));
    });
  }, [projects, search, statusFilter, priorityFilter]);

  const counts = useMemo(() => {
    const total = projects.length;
    const inProgress = projects.filter(
      (p) => p.status === "In Progress",
    ).length;
    const pendingOrHold = projects.filter(
      (p) => p.status === "Pending" || p.status === "On Hold",
    ).length;
    const completed = projects.filter((p) => p.status === "Completed").length;
    return { total, inProgress, pendingOrHold, completed };
  }, [projects]);

  return (
    <EmployeeShell title="My Projects">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ============================================================ */}
        {/* PAGE HEADER                                                  */}
        {/* ============================================================ */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              Employee Workspace / My Projects
            </p>
            <h2 className="mt-1 flex items-center gap-2.5 text-2xl font-bold tracking-tight">
              <FolderKanban className="size-6 text-primary" />
              My Assigned Projects
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Welcome, {employeeName}. View project statuses and update work
              progress directly in the database.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadProjects()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>

            <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "table"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="size-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "grid"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-3.5" />
                Cards
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* KPI SUMMARY CARDS                                            */}
        {/* ============================================================ */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div
            onClick={() => setStatusFilter("All")}
            className={`cursor-pointer rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md ${
              statusFilter === "All"
                ? "border-primary/60 ring-2 ring-primary/15"
                : "border-border"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Assigned Projects
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight">
                  {counts.total}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Synced with PostgreSQL
                </p>
              </div>
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                <Building2 className="size-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() =>
              setStatusFilter(
                statusFilter === "In Progress" ? "All" : "In Progress",
              )
            }
            className={`cursor-pointer rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md ${
              statusFilter === "In Progress"
                ? "border-blue-500/60 ring-2 ring-blue-500/15"
                : "border-border"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                  In Progress
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight">
                  {counts.inProgress}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Active execution &amp; fitting
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                <Wrench className="size-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() =>
              setStatusFilter(statusFilter === "Pending" ? "All" : "Pending")
            }
            className={`cursor-pointer rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md ${
              statusFilter === "Pending"
                ? "border-amber-500/60 ring-2 ring-amber-500/15"
                : "border-border"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
                  Pending / On Hold
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight">
                  {counts.pendingOrHold}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Awaiting site readiness
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <Clock className="size-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() =>
              setStatusFilter(
                statusFilter === "Completed" ? "All" : "Completed",
              )
            }
            className={`cursor-pointer rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md ${
              statusFilter === "Completed"
                ? "border-emerald-500/60 ring-2 ring-emerald-500/15"
                : "border-border"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                  Completed
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight">
                  {counts.completed}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Signed off &amp; handed over
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                <CheckCircle2 className="size-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-600">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              className="rounded p-1 hover:bg-red-500/10"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-700">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="rounded p-1 hover:bg-emerald-500/10"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* FILTER & SEARCH BAR                                          */}
        {/* ============================================================ */}
        <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project code, name, client, site, or status..."
                className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1">
                {(["All", ...STATUSES] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      statusFilter === status
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as "All" | ProjectPriority)
                }
                className="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
              >
                <option value="All">All Priorities</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>

              {(search ||
                statusFilter !== "All" ||
                priorityFilter !== "All") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("All");
                    setPriorityFilter("All");
                  }}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* PROJECT LIST (TABLE OR CARDS)                                */}
        {/* ============================================================ */}
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-border bg-card py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading your assigned projects...
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
            <FolderKanban className="mx-auto mb-3 size-10 text-muted-foreground/60" />
            <p className="text-base font-semibold">
              {projects.length === 0
                ? "No projects assigned to you yet"
                : "No matching projects found"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {projects.length === 0
                ? "Projects assigned to your profile will appear here."
                : "Try adjusting your search keywords or status filters."}
            </p>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                  setPriorityFilter("All");
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Assigned Projects Directory
                </span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                  {filteredProjects.length} of {projects.length}
                </span>
              </div>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Change status directly in the Status column to save to PostgreSQL
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="p-4">Code</th>
                    <th className="p-4">Project &amp; Client</th>
                    <th className="p-4">Site Location</th>
                    <th className="p-4">My Role</th>
                    <th className="p-4">Stage</th>
                    <th className="p-4">Progress</th>
                    <th className="p-4">Target Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Update Status</th>
                    <th className="p-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProjects.map((project) => (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="p-4 font-mono text-xs font-bold text-primary whitespace-nowrap">
                        {project.code}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-foreground">
                          {project.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {project.clientName}
                        </p>
                      </td>
                      <td className="p-4 text-xs text-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5 shrink-0 text-primary" />
                          {project.siteLocation || "--"}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-medium text-foreground">
                        {project.myRole}
                      </td>
                      <td className="p-4 text-xs whitespace-nowrap">
                        <span className="rounded-md bg-muted px-2.5 py-1 font-medium">
                          {project.stage}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-[#7c4a1d] transition-all duration-300"
                              style={{
                                width: `${Math.min(100, Math.max(0, project.progress))}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-semibold">
                            {project.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(project.targetDate)}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[project.status]}`}
                        >
                          {project.status}
                        </span>
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Update status for ${project.code}`}
                            value={project.status}
                            disabled={busyProjectId === project.id}
                            onChange={(e) =>
                              void handleStatusChange(
                                project,
                                e.target.value as ProjectStatus,
                              )
                            }
                            className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium outline-none focus:border-primary disabled:opacity-50"
                          >
                            {STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          {busyProjectId === project.id && (
                            <Loader2 className="size-3.5 animate-spin text-primary" />
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedProjectId(project.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#7c4a1d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#663c16] transition-colors"
                        >
                          View
                          <ChevronRight className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <article
                key={project.id}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  {/* Top Row: Code & Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-primary/10 px-2.5 py-1 font-mono text-xs font-bold text-primary">
                      {project.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGE[project.priority]}`}
                      >
                        {project.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[project.status]}`}
                      >
                        {project.status}
                      </span>
                    </div>
                  </div>

                  {/* Title & Client */}
                  <h3 className="mt-3.5 text-base font-bold leading-snug text-foreground group-hover:text-primary transition-colors">
                    {project.name}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    Client: {project.clientName}
                  </p>

                  {/* Site & Role Metadata */}
                  <div className="mt-4 space-y-2 rounded-xl bg-muted/40 p-3 text-xs">
                    <div className="flex items-center gap-2 text-foreground">
                      <MapPin className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">{project.siteLocation}</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <UserCheck className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">
                        <span className="text-muted-foreground">My Role: </span>
                        <span className="font-semibold">{project.myRole}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <Layers className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">
                        <span className="text-muted-foreground">Stage: </span>
                        <span className="font-semibold">{project.stage}</span>
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">
                        Completion
                      </span>
                      <span className="font-bold text-foreground">
                        {project.progress}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-[#7c4a1d] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, project.progress))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Next Milestone */}
                  <div className="mt-4 rounded-xl border border-border/70 bg-background/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Next Milestone
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-foreground line-clamp-1">
                      {project.nextMilestone || "—"}
                    </p>
                  </div>
                </div>

                {/* Footer with Direct Status Update */}
                <div className="mt-5 space-y-3 border-t border-border pt-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`status-${project.id}`}
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Status:
                    </label>
                    <div className="flex items-center gap-1.5">
                      {busyProjectId === project.id && (
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                      )}
                      <select
                        id={`status-${project.id}`}
                        value={project.status}
                        disabled={busyProjectId === project.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            project,
                            e.target.value as ProjectStatus,
                          )
                        }
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold outline-none focus:border-primary disabled:opacity-50"
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="size-3.5" />
                      <span>Due {formatDate(project.targetDate)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#7c4a1d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#663c16] transition-colors"
                    >
                      View Details
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* PROJECT DETAILS & STATUS UPDATE MODAL                          */}
      {/* ============================================================== */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border bg-muted/30 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                    {selectedProject.code}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[selectedProject.status]}`}
                  >
                    {selectedProject.status}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PRIORITY_BADGE[selectedProject.priority]}`}
                  >
                    {selectedProject.priority} Priority
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-foreground">
                  {selectedProject.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Client: {selectedProject.clientName} • Project Lead:{" "}
                  {selectedProject.projectLead}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close project details"
                onClick={() => setSelectedProjectId(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Overview Stats */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 text-primary" />
                    Site Location
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedProject.siteLocation}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Ruler className="size-3.5 text-primary" />
                    Measured Area
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedProject.measuredArea || "--"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5 text-primary" />
                    Target Handover
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {formatDate(selectedProject.targetDate)}
                  </p>
                </div>
              </div>

              {/* Update Status & Stage Form (PostgreSQL Persisted) */}
              <form
                onSubmit={handleSaveModalStatus}
                className="rounded-xl border border-border bg-muted/20 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Update Project Status &amp; Stage
                  </h4>
                  <span className="text-xs font-bold text-primary">
                    {selectedProject.progress}% Complete
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Project Status
                    </label>
                    <select
                      value={modalStatus}
                      onChange={(e) =>
                        setModalStatus(e.target.value as ProjectStatus)
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Execution Stage
                    </label>
                    <select
                      value={modalStage}
                      onChange={(e) =>
                        setModalStage(e.target.value as ProjectStage)
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      {STAGE_ORDER.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Next Milestone
                  </label>
                  <input
                    type="text"
                    value={modalMilestone}
                    onChange={(e) => setModalMilestone(e.target.value)}
                    placeholder="Next deliverable or site milestone..."
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busyProjectId === selectedProject.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7c4a1d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#663c16] disabled:opacity-50"
                  >
                    {busyProjectId === selectedProject.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Save Status Update
                  </button>
                </div>
              </form>

              {/* Project Summary */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Scope Overview
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                  {selectedProject.summary}
                </p>
              </div>

              {/* Stage Stepper */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Execution Stage Pipeline
                </h4>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {STAGE_ORDER.map((stage, index) => {
                    const currentIdx = STAGE_ORDER.indexOf(
                      selectedProject.stage,
                    );
                    const isCompleted =
                      index < currentIdx ||
                      selectedProject.stage === "Completed";
                    const isCurrent =
                      stage === selectedProject.stage &&
                      selectedProject.stage !== "Completed";

                    return (
                      <div
                        key={stage}
                        className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-semibold ${
                          isCurrent
                            ? "border-[#7c4a1d] bg-[#7c4a1d] text-white shadow-xs"
                            : isCompleted
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-border bg-muted/30 text-muted-foreground"
                        }`}
                      >
                        {stage}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deliverables Checklist */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <ClipboardCheck className="size-4 text-primary" />
                    Deliverables &amp; Items (
                    {selectedProject.deliverables.length})
                  </h4>
                  <span className="text-[11px] text-muted-foreground">
                    Click item to save progress to database
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  {selectedProject.deliverables.map((deliv) => (
                    <button
                      key={deliv.id}
                      type="button"
                      disabled={busyProjectId === selectedProject.id}
                      onClick={() =>
                        void handleToggleDeliverable(selectedProject, deliv.id)
                      }
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors disabled:opacity-60 ${
                        deliv.done
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-border bg-background hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
                            deliv.done
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-muted-foreground/40 bg-white"
                          }`}
                        >
                          {deliv.done && <CheckCircle2 className="size-3" />}
                        </span>
                        <div>
                          <p
                            className={`text-sm font-semibold ${
                              deliv.done
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            }`}
                          >
                            {deliv.item}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {deliv.specs}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                        {deliv.quantity}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Site Updates & Notes */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Site Updates &amp; Field Notes
                </h4>

                <form onSubmit={handleAddNote} className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Add a field update or blocker note..."
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !newNote.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7c4a1d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#663c16] disabled:opacity-50"
                  >
                    {savingNote ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <MessageSquarePlus className="size-4" />
                    )}
                    Post Note
                  </button>
                </form>

                <div className="mt-3 space-y-2.5">
                  {selectedProject.updates.map((upd) => (
                    <div
                      key={upd.id}
                      className="rounded-xl border border-border bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          {upd.author}
                        </span>
                        <span className="text-muted-foreground">
                          {upd.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-foreground">{upd.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-border bg-muted/20 px-6 py-3">
              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </EmployeeShell>
  );
}
