import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import { ManagerShell } from "@/components/erp/ManagerShell";
import { api, errorText } from "@/features/operations/api";
import { getCurrentUser } from "@/lib/auth";

type TeamMember = {
  id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  designation?: string | null;
  department?: string | null;
  joining_date?: string | null;
  profile_photo?: string | null;
  status: string;
  total_tasks: number;
  active_tasks: number;
  completed_tasks: number;
  blocked_tasks: number;
  progress_count: number;
  last_progress_date?: string | null;
  today_check_in?: string | null;
  today_check_out?: string | null;
  today_attendance_status: "Present" | "Checked Out" | "Not Checked In" | string;
  pending_leaves: number;
};

type TeamMemberDetail = TeamMember & {
  recentTasks: {
    id: string;
    taskId: string;
    workstream: string;
    taskActivity: string;
    priority: string;
    status: string;
    targetDate?: string | null;
  }[];
  recentAttendance: {
    id: string;
    attendance_date: string;
    check_in_at?: string | null;
    check_out_at?: string | null;
    status: string;
  }[];
  recentProgress: {
    id: string;
    progress_date: string;
    work_summary: string;
    hours_worked?: number | null;
    blockers?: string | null;
  }[];
  recentLeaves: {
    id: string;
    leave_type: string;
    start_date: string;
    end_date: string;
    status: string;
  }[];
};

type TeamSummary = {
  totalEmployees: number;
  presentToday: number;
  totalActiveTasks: number;
  completedTasks: number;
  pendingLeaves: number;
  designationsCount: number;
};

const EMPTY_SUMMARY: TeamSummary = {
  totalEmployees: 0,
  presentToday: 0,
  totalActiveTasks: 0,
  completedTasks: 0,
  pendingLeaves: 0,
  designationsCount: 0,
};

function formatDate(value?: string | null): string {
  if (!value) return "--";
  const raw = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00`)
    : new Date(raw);

  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value?: string | null): string {
  if (!value) return "--:--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function attendanceTone(status: string): string {
  if (status === "Present") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
  if (status === "Checked Out") {
    return "bg-blue-500/15 text-blue-700 dark:text-blue-400";
  }
  return "bg-muted text-muted-foreground";
}

function MemberAvatar({
  name,
  photo,
  size = "md",
}: {
  name: string;
  photo?: string | null;
  size?: "md" | "lg";
}) {
  const dims = size === "lg" ? "h-14 w-14 text-base" : "h-11 w-11 text-xs";
  if (photo) {
    return (
      <img
        src={photo}
        alt={name}
        className={`${dims} shrink-0 rounded-full border border-border object-cover`}
      />
    );
  }
  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary`}
    >
      {getInitials(name)}
    </div>
  );
}

export default function ManagerTeamPage() {
  const user = getCurrentUser();

  const [employees, setEmployees] = useState<TeamMember[]>([]);
  const [designations, setDesignations] = useState<string[]>([]);
  const [summary, setSummary] = useState<TeamSummary>(EMPTY_SUMMARY);
  const [department, setDepartment] = useState(user?.department ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [designationFilter, setDesignationFilter] = useState("All");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const [selectedMember, setSelectedMember] =
    useState<TeamMemberDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (designationFilter && designationFilter !== "All") {
        params.set("designation", designationFilter);
      }

      const query = params.toString();
      const res = await api(query ? `/manager/team?${query}` : "/manager/team");

      setEmployees(Array.isArray(res.employees) ? res.employees : []);
      setDesignations(Array.isArray(res.designations) ? res.designations : []);
      setSummary(res.summary ?? EMPTY_SUMMARY);
      setDepartment(res.department || user?.department || "");
    } catch (err) {
      setError(errorText(err, "Unable to load department employees."));
    } finally {
      setLoading(false);
    }
  }, [search, designationFilter, user?.department]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const openMemberDetail = async (member: TeamMember) => {
    setSelectedMember({
      ...member,
      recentTasks: [],
      recentAttendance: [],
      recentProgress: [],
      recentLeaves: [],
    });
    setDetailLoading(true);
    try {
      const res = await api(`/manager/team/${member.id}`);
      if (res.employee) {
        setSelectedMember(res.employee);
      }
    } catch {
      // Preserve summary view if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const exportCsv = () => {
    const header = [
      "Full Name",
      "Email",
      "Phone",
      "Designation",
      "Department",
      "Joining Date",
      "Status",
      "Today Attendance",
      "Active Tasks",
      "Completed Tasks",
      "Progress Logs",
    ];

    const escapeCell = (val: unknown) => {
      const s = String(val ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = employees.map((e) =>
      [
        e.full_name,
        e.email,
        e.phone || "",
        e.designation || "",
        e.department || department,
        e.joining_date || "",
        e.status || "Active",
        e.today_attendance_status || "Not Checked In",
        e.active_tasks ?? 0,
        e.completed_tasks ?? 0,
        e.progress_count ?? 0,
      ]
        .map(escapeCell)
        .join(",")
    );

    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `department-team-${(department || "roster")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters = Boolean(
    search.trim() || (designationFilter && designationFilter !== "All")
  );

  return (
    <ManagerShell title="Team Overview">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Team Overview</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              View the active employees assigned to your department, their roles, and current workload.
            </p>
            {department && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                Department: {department}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadTeam()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={loading || employees.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadTeam()}
              className="ml-auto font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Active Employees</p>
              <Users className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.totalEmployees}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Assigned to your department
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Present Today</p>
              <UserCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.presentToday}
              <span className="text-base font-medium text-muted-foreground">
                {" "}
                / {summary.totalEmployees}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Checked in or completed shift today
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Open Team Tasks</p>
              <ClipboardList className="h-5 w-5 text-blue-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.totalActiveTasks}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.completedTasks} completed across team
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Designations</p>
              <BriefcaseBusiness className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.designationsCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.pendingLeaves} pending leave request{summary.pendingLeaves === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        {/* Directory & Filters */}
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee name, email, designation, or phone..."
                className="w-full rounded-lg border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>

            <select
              value={designationFilter}
              onChange={(e) => setDesignationFilter(e.target.value)}
              aria-label="Filter by designation"
              className="rounded-lg border border-input bg-background px-3 py-2.5 text-sm"
            >
              <option value="All">All Designations</option>
              {designations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-label="Cards view"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === "cards"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === "table"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDesignationFilter("All");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
                Clear
              </button>
            )}
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">
              Active Department Team
            </h3>
            <span className="text-sm text-muted-foreground">
              {employees.length} employee{employees.length === 1 ? "" : "s"}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading department employees...
            </div>
          ) : employees.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-14 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 font-medium text-foreground">
                No active team members found
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Try clearing or adjusting your search and designation filters."
                  : "No active employees are currently assigned to your department."}
              </p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {employees.map((member) => (
                <article
                  key={member.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-background p-5 transition hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <MemberAvatar
                          name={member.full_name}
                          photo={member.profile_photo}
                        />
                        <div className="min-w-0">
                          <h4 className="truncate font-semibold text-foreground">
                            {member.full_name}
                          </h4>
                          <p className="truncate text-xs text-muted-foreground">
                            {member.designation || "Employee"}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {member.status || "Active"}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{member.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{member.phone || "Not provided"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                        <span>Joined: {formatDate(member.joining_date)}</span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-muted/30 p-2.5 text-center">
                      <div>
                        <p className="text-[11px] text-muted-foreground">Open Tasks</p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                          {member.active_tasks}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Completed</p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-emerald-600">
                          {member.completed_tasks}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Progress Logs</p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-blue-600">
                          {member.progress_count}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${attendanceTone(
                        member.today_attendance_status
                      )}`}
                    >
                      <CalendarCheck className="h-3 w-3" />
                      {member.today_attendance_status}
                    </span>

                    <button
                      type="button"
                      onClick={() => void openMemberDetail(member)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Profile
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs whitespace-nowrap text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Designation</th>
                    <th className="px-4 py-3 font-medium">Contact</th>
                    <th className="px-4 py-3 font-medium">Joining Date</th>
                    <th className="px-4 py-3 font-medium">Today</th>
                    <th className="px-4 py-3 font-medium">Tasks</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {employees.map((member) => (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <MemberAvatar
                            name={member.full_name}
                            photo={member.profile_photo}
                          />
                          <div>
                            <p className="font-semibold text-foreground">
                              {member.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground">
                        {member.designation || "Employee"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {member.phone || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {formatDate(member.joining_date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${attendanceTone(
                            member.today_attendance_status
                          )}`}
                        >
                          {member.today_attendance_status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums">
                        {member.active_tasks} open / {member.completed_tasks} done
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void openMemberDetail(member)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Member Detail Modal */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-member-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div className="flex items-center gap-3">
                <MemberAvatar
                  name={selectedMember.full_name}
                  photo={selectedMember.profile_photo}
                  size="lg"
                />
                <div>
                  <h3
                    id="team-member-modal-title"
                    className="text-lg font-bold text-foreground"
                  >
                    {selectedMember.full_name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {selectedMember.designation || "Employee"} •{" "}
                    {selectedMember.department || department}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Close team member profile"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5 text-sm">
              {detailLoading && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading latest tasks, attendance, and progress...
                </div>
              )}

              {/* Contact & Employment */}
              <div className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2">
                <div className="flex items-center gap-2 text-xs">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">{selectedMember.email}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">
                    {selectedMember.phone || "Not provided"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <CalendarDays className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">
                    Joined {formatDate(selectedMember.joining_date)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="truncate text-foreground">
                    {selectedMember.address || "Address not updated"}
                  </span>
                </div>
              </div>

              {/* Tasks & Progress side by side */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <ClipboardList className="h-3.5 w-3.5 text-primary" />
                      Assigned Tasks ({selectedMember.recentTasks.length})
                    </h4>
                    <Link
                      to="/manager-tasks"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Manage Tasks
                    </Link>
                  </div>
                  {selectedMember.recentTasks.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No tasks assigned yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedMember.recentTasks.slice(0, 5).map((t) => (
                        <li
                          key={t.id}
                          className="rounded-lg border border-border/60 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-primary">
                              {t.taskId}
                            </span>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">
                              {t.status}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-medium text-foreground">
                            {t.taskActivity}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <TrendingUp className="h-3.5 w-3.5 text-primary" />
                      Recent Progress ({selectedMember.recentProgress.length})
                    </h4>
                    <Link
                      to="/manager-progress"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View All
                    </Link>
                  </div>
                  {selectedMember.recentProgress.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No daily progress reports yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedMember.recentProgress.map((p) => (
                        <li
                          key={p.id}
                          className="rounded-lg border border-border/60 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {formatDate(p.progress_date)}
                            </span>
                            <span>
                              {p.hours_worked != null ? `${p.hours_worked}h` : "--"}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-muted-foreground">
                            {p.work_summary}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Recent Attendance */}
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Recent Attendance
                  </h4>
                  <Link
                    to="/manager-attendance"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Attendance Portal
                  </Link>
                </div>
                {selectedMember.recentAttendance.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No attendance records found.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {selectedMember.recentAttendance.slice(0, 6).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-lg border border-border/60 p-2.5 text-xs"
                      >
                        <p className="font-semibold text-foreground">
                          {formatDate(a.attendance_date)}
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          In: {formatTime(a.check_in_at)} • Out:{" "}
                          {formatTime(a.check_out_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </ManagerShell>
  );
}
