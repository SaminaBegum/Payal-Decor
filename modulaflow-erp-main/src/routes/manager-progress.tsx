import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  FileDown,
  Loader2,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { ManagerShell } from "@/components/erp/ManagerShell";
import { api, errorText } from "@/features/operations/api";
import { getCurrentUser } from "@/lib/auth";
import {
  downloadDailyProgressPdf,
  type DailyProgressPdfEntry,
} from "@/lib/dailyProgressPdf";

type TeamProgressRecord = DailyProgressPdfEntry & {
  id: string;
  employee_id: string;
  full_name: string;
  employee_name?: string | null;
  email?: string | null;
  designation?: string | null;
  department?: string | null;
  progress_date: string;
  work_summary: string;
  completed_work?: string | null;
  pending_work?: string | null;
  blockers?: string | null;
  hours_worked?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type TeamMemberSummary = {
  id: string;
  full_name: string;
  email?: string | null;
  designation?: string | null;
  department?: string | null;
  reportCount: number;
  totalHours: number;
  submittedToday: boolean;
  lastReportDate?: string | null;
};

type DepartmentSummary = {
  totalReports: number;
  todayReports: number;
  activeTodayMembers: number;
  blockerReports: number;
  totalHours: number;
  teamSize: number;
};

type DatePreset = "all" | "today" | "week" | "month" | "custom";

const EMPTY_SUMMARY: DepartmentSummary = {
  totalReports: 0,
  todayReports: 0,
  activeTodayMembers: 0,
  blockerReports: 0,
  totalHours: 0,
  teamSize: 0,
};

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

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
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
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
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ManagerProgressPage() {
  const user = getCurrentUser();

  const [reports, setReports] = useState<TeamProgressRecord[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamMemberSummary[]>([]);
  const [summary, setSummary] = useState<DepartmentSummary>(EMPTY_SUMMARY);
  const [department, setDepartment] = useState(user?.department ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [onlyBlockers, setOnlyBlockers] = useState(false);

  const [selectedReport, setSelectedReport] = useState<TeamProgressRecord | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);

  const effectiveDates = useMemo(() => {
    const today = new Date();
    const todayKey = toLocalDateKey(today);

    if (datePreset === "today") {
      return { start: todayKey, end: todayKey };
    }
    if (datePreset === "week") {
      const weekAgo = new Date(today);
      weekAgo.setDate(today.getDate() - 6);
      return { start: toLocalDateKey(weekAgo), end: todayKey };
    }
    if (datePreset === "month") {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start: toLocalDateKey(monthStart), end: todayKey };
    }
    if (datePreset === "custom") {
      return { start: startDate, end: endDate };
    }
    return { start: "", end: "" };
  }, [datePreset, startDate, endDate]);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      params.set("limit", "200");
      if (employeeFilter) params.set("employeeId", employeeFilter);
      if (effectiveDates.start) params.set("startDate", effectiveDates.start);
      if (effectiveDates.end) params.set("endDate", effectiveDates.end);
      if (search.trim()) params.set("search", search.trim());
      if (onlyBlockers) params.set("hasBlockers", "true");

      const res = await api(`/manager/progress?${params.toString()}`);

      setReports(Array.isArray(res.progress) ? res.progress : []);
      setTeamSummary(Array.isArray(res.teamSummary) ? res.teamSummary : []);
      setSummary(res.summary ?? EMPTY_SUMMARY);
      setDepartment(res.department || user?.department || "");
    } catch (err) {
      setError(errorText(err, "Unable to fetch team progress."));
    } finally {
      setLoading(false);
    }
  }, [
    employeeFilter,
    effectiveDates.start,
    effectiveDates.end,
    search,
    onlyBlockers,
    user?.department,
  ]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      employeeFilter ||
      datePreset !== "all" ||
      onlyBlockers
  );

  const clearFilters = () => {
    setSearch("");
    setEmployeeFilter("");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setOnlyBlockers(false);
  };

  const openReportDetail = async (entry: TeamProgressRecord) => {
    setSelectedReport(entry);
    setDetailLoading(true);
    try {
      const res = await api(`/manager/progress/${entry.id}`);
      if (res.progress) {
        setSelectedReport(res.progress);
      }
    } catch {
      // Keep list data if detail refresh fails silently
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadPdf = (entries: TeamProgressRecord[], label?: string) => {
    if (entries.length === 0) {
      toast.error("No team progress reports to export.");
      return;
    }

    const activeEmp = teamSummary.find((m) => m.id === employeeFilter);
    downloadDailyProgressPdf({
      reports: entries.map((r) => ({
        ...r,
        employee_name: r.employee_name || r.full_name,
      })),
      employeeName:
        activeEmp?.full_name ||
        (department ? `${department} Team` : "Department Team"),
      filterLabel: label || (hasActiveFilters ? "Filtered View" : "All Reports"),
    });
    toast.success("Team progress PDF downloaded.");
  };

  const filteredHoursTotal = useMemo(
    () =>
      reports.reduce((acc, item) => {
        const hrs = Number(item.hours_worked);
        return Number.isFinite(hrs) ? acc + hrs : acc;
      }, 0),
    [reports]
  );

  return (
    <ManagerShell title="Team Progress">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-foreground">
              Team Progress
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Review daily work updates, hours logged, and blockers submitted by your department.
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
              onClick={() => void loadProgress()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf(reports)}
              disabled={loading || reports.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadProgress()}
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
              <p className="text-sm text-muted-foreground">Total Reports</p>
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.totalReports}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Showing {reports.length} matching update{reports.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Submitted Today</p>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.activeTodayMembers}
              <span className="text-base font-medium text-muted-foreground">
                {" "}
                / {summary.teamSize}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.todayReports} report{summary.todayReports === 1 ? "" : "s"} logged today
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Hours Logged</p>
              <Clock3 className="h-5 w-5 text-blue-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {hasActiveFilters
                ? filteredHoursTotal.toFixed(1)
                : summary.totalHours.toFixed(1)}
              h
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {hasActiveFilters ? "Across filtered entries" : "Department total hours"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOnlyBlockers((prev) => !prev)}
            className={`rounded-xl border p-5 text-left shadow-xs transition ${
              onlyBlockers
                ? "border-amber-500 bg-amber-50/70 dark:bg-amber-950/20"
                : "border-border bg-card hover:border-amber-400/60"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">With Blockers</p>
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {summary.blockerReports}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {onlyBlockers ? "Click to show all reports" : "Click to filter blockers"}
            </p>
          </button>
        </div>

        {/* Department Team Submission Status */}
        {teamSummary.length > 0 && (
          <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">
                  Team Submission Status
                </h3>
              </div>
              {employeeFilter && (
                <button
                  type="button"
                  onClick={() => setEmployeeFilter("")}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Show all members
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {teamSummary.map((member) => {
                const selected = employeeFilter === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() =>
                      setEmployeeFilter((prev) =>
                        prev === member.id ? "" : member.id
                      )
                    }
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border bg-background hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {getInitials(member.full_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {member.full_name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.designation || "Employee"}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            member.submittedToday
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {member.submittedToday ? "Submitted Today" : "Pending Today"}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {member.reportCount} logs • {member.totalHours.toFixed(1)}h
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Filters & Reports List */}
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <div className="mb-5 flex flex-col gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by employee, summary, completed, pending or blocker..."
                  className="w-full rounded-lg border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                aria-label="Filter by employee"
                className="rounded-lg border border-input bg-background px-3 py-2.5 text-sm"
              >
                <option value="">All Team Members</option>
                {teamSummary.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name}
                  </option>
                ))}
              </select>

              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                aria-label="Filter by date range"
                className="rounded-lg border border-input bg-background px-3 py-2.5 text-sm"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">This Month</option>
                <option value="custom">Custom Range</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyBlockers((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                  onlyBlockers
                    ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    : "border-input bg-background text-foreground hover:bg-muted"
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
                Blockers Only
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                  Clear
                </button>
              )}
            </div>

            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-muted/30 p-3 text-sm">
                <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  From
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  To
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">
              Submitted Daily Progress Reports
            </h3>
            <span className="text-sm text-muted-foreground">
              {reports.length} report{reports.length === 1 ? "" : "s"}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading team progress reports...
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-14 text-center">
              <TrendingUp className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 font-medium text-foreground">
                No team progress reports found
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Try clearing or adjusting your search and filters."
                  : "Employees in your department have not submitted progress updates yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reports.map((report) => {
                const hasBlocker = Boolean(
                  report.blockers && report.blockers.trim()
                );
                const submittedAt = formatTime(report.created_at);

                return (
                  <article
                    key={report.id}
                    className="rounded-xl border border-border bg-background p-5 transition hover:border-primary/40"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {getInitials(report.full_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-foreground">
                              {report.full_name}
                            </h4>
                            {report.designation && (
                              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                                {report.designation}
                              </span>
                            )}
                            {hasBlocker && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-3 w-3" />
                                Blocker Reported
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5" />
                              {formatDate(report.progress_date)}
                              {submittedAt ? ` at ${submittedAt}` : ""}
                            </span>
                            {report.hours_worked != null && (
                              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                <Clock3 className="h-3.5 w-3.5 text-blue-600" />
                                {report.hours_worked} hrs worked
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void openReportDetail(report)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadPdf(
                              [report],
                              formatDate(report.progress_date)
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-foreground">
                      {report.work_summary}
                    </p>

                    {(report.completed_work ||
                      report.pending_work ||
                      report.blockers) && (
                      <div className="mt-4 grid gap-3 border-t border-border/70 pt-3 md:grid-cols-3">
                        <div className="rounded-lg bg-emerald-500/5 p-3">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Completed Work
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {report.completed_work || "Not specified"}
                          </p>
                        </div>

                        <div className="rounded-lg bg-blue-500/5 p-3">
                          <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                            Pending Work
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {report.pending_work || "None listed"}
                          </p>
                        </div>

                        <div className="rounded-lg bg-amber-500/5 p-3">
                          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            Blockers
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {report.blockers || "No blockers"}
                          </p>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="progress-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <h3
                  id="progress-detail-title"
                  className="text-lg font-bold text-foreground"
                >
                  Daily Progress Details
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedReport.full_name} •{" "}
                  {selectedReport.designation || "Employee"} •{" "}
                  {formatDate(selectedReport.progress_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-sm">
              {detailLoading && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Refreshing latest entry...
                </div>
              )}

              <div className="flex flex-wrap gap-3 text-xs">
                <span className="rounded-full bg-muted px-3 py-1 font-medium text-foreground">
                  Date: {formatDate(selectedReport.progress_date)}
                </span>
                <span className="rounded-full bg-blue-500/10 px-3 py-1 font-medium text-blue-700 dark:text-blue-400">
                  Hours: {selectedReport.hours_worked ?? "--"}
                </span>
                {selectedReport.department && (
                  <span className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">
                    {selectedReport.department}
                  </span>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Work Summary
                </p>
                <p className="mt-1.5 whitespace-pre-line rounded-lg border border-border bg-background p-3 text-foreground">
                  {selectedReport.work_summary}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  Completed Work
                </p>
                <p className="mt-1.5 whitespace-pre-line rounded-lg border border-border bg-background p-3 text-muted-foreground">
                  {selectedReport.completed_work || "Not specified"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                  Pending Work
                </p>
                <p className="mt-1.5 whitespace-pre-line rounded-lg border border-border bg-background p-3 text-muted-foreground">
                  {selectedReport.pending_work || "None listed"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  Blockers / Challenges
                </p>
                <p className="mt-1.5 whitespace-pre-line rounded-lg border border-border bg-background p-3 text-muted-foreground">
                  {selectedReport.blockers || "No blockers reported"}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() =>
                  handleDownloadPdf(
                    [selectedReport],
                    formatDate(selectedReport.progress_date)
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                <FileDown className="h-4 w-4" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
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
