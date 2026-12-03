import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Clock3,
  FileDown,
  Loader2,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { EmployeeShell } from "@/components/erp/EmployeeShell";
import { getAuthToken, getCurrentUser } from "@/lib/auth";
import {
  downloadDailyProgressPdf,
  type DailyProgressPdfEntry,
} from "@/lib/dailyProgressPdf";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

type ProgressRecord = DailyProgressPdfEntry & {
  id?: number | string;
  employee_name?: string | null;
  progress_date: string;
  work_summary: string;
  completed_work?: string | null;
  pending_work?: string | null;
  blockers?: string | null;
  hours_worked?: number | string | null;
  created_at?: string | null;
};

function toDateKey(value?: string | null) {
  if (!value) return "";
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getTodayDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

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

function formatTime(value?: string | null) {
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

export default function EmployeeProgressPage() {
  const currentUser = getCurrentUser();
  const [reports, setReports] = useState<ProgressRecord[]>([]);
  const [employeeName, setEmployeeName] = useState(currentUser?.name || "");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("All");
  const [error, setError] = useState("");

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch(`${API_BASE}/daily-progress`, {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load daily progress reports.",
        );
      }

      setReports(Array.isArray(data.progress) ? data.progress : []);
      if (data.employee?.full_name) {
        setEmployeeName(String(data.employee.full_name));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load daily progress reports.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const todayKey = getTodayDateKey();

  const todayCount = useMemo(
    () =>
      reports.filter(
        (item) =>
          toDateKey(item.progress_date) === todayKey ||
          toDateKey(item.created_at) === todayKey,
      ).length,
    [reports, todayKey],
  );

  const totalHours = useMemo(
    () =>
      reports.reduce((sum, item) => {
        const hrs = Number(item.hours_worked);
        return Number.isFinite(hrs) ? sum + hrs : sum;
      }, 0),
    [reports],
  );

  const blockerCount = useMemo(
    () =>
      reports.filter((item) => {
        const blocker = String(item.blockers || "").trim().toLowerCase();
        return Boolean(blocker && blocker !== "none" && blocker !== "no");
      }).length,
    [reports],
  );

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase();

    return reports.filter((item) => {
      const matchesSearch =
        !query ||
        [
          item.work_summary,
          item.completed_work,
          item.pending_work,
          item.blockers,
          formatDate(item.progress_date),
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      if (!matchesSearch) return false;

      if (filterMode === "Today") {
        return (
          toDateKey(item.progress_date) === todayKey ||
          toDateKey(item.created_at) === todayKey
        );
      }

      if (filterMode === "Blockers") {
        const blocker = String(item.blockers || "").trim().toLowerCase();
        return Boolean(blocker && blocker !== "none" && blocker !== "no");
      }

      return true;
    });
  }, [reports, search, filterMode, todayKey]);

  const formattedTotalHours =
    Number.isInteger(totalHours) ? String(totalHours) : totalHours.toFixed(1);

  const activeFilterLabel =
    filterMode === "Today"
      ? "Today"
      : filterMode === "Blockers"
        ? "With Blockers"
        : search.trim()
          ? `Search: ${search.trim()}`
          : "All Reports";

  const handleDownloadPdf = (
    targetReports: ProgressRecord[],
    filterLabel: string,
  ) => {
    if (targetReports.length === 0) {
      toast.error("No progress reports available to export.");
      return;
    }

    try {
      const { filename } = downloadDailyProgressPdf({
        reports: targetReports,
        employeeName: employeeName || "Employee",
        filterLabel,
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to generate PDF report.";
      setError(message);
      toast.error(message);
    }
  };

  return (
    <EmployeeShell title="Daily Progress">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              Employee Workspace / Daily Progress
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              Daily Progress Reports
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Review all daily work updates submitted from My Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/employee-dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Submit Update
              <ArrowRight className="size-4" />
            </Link>

            <button
              type="button"
              onClick={() => handleDownloadPdf(filteredReports, activeFilterLabel)}
              disabled={loading || filteredReports.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <FileDown className="size-4" />
              Download PDF
            </button>

            <button
              type="button"
              onClick={() => void loadProgress()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw
                className={`size-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Total Reports</p>
            <p className="mt-2 text-2xl font-bold">{reports.length}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Submitted Today</p>
            <p className="mt-2 text-2xl font-bold">{todayCount}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Total Hours Logged</p>
            <p className="mt-2 text-2xl font-bold">{formattedTotalHours}h</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Reports With Blockers</p>
            <p className="mt-2 text-2xl font-bold">{blockerCount}</p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <TrendingUp className="size-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Submitted Progress Updates</h3>
              <p className="text-sm text-muted-foreground">
                {filteredReports.length} of {reports.length} reports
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
                placeholder="Search work summary, completed, pending or blockers..."
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <select
              aria-label="Filter daily progress reports"
              value={filterMode}
              onChange={(event) => setFilterMode(event.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="All">All Reports</option>
              <option value="Today">Today</option>
              <option value="Blockers">With Blockers</option>
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              Loading daily progress...
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center">
              <ClipboardList className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="font-medium">
                {reports.length === 0
                  ? "No progress reports submitted yet."
                  : "No matching progress reports found."}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {reports.length === 0
                  ? "Submit your daily work update from My Dashboard and it will appear here."
                  : "Try changing your search or filter."}
              </p>
              {reports.length === 0 && (
                <Link
                  to="/employee-dashboard"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Go to My Dashboard
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReports.map((item, index) => {
                const submittedTime = formatTime(item.created_at);

                return (
                  <article
                    key={item.id ?? `${item.progress_date}-${index}`}
                    className="rounded-xl border border-border p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <CalendarDays className="size-3.5 text-primary" />
                          {formatDate(item.progress_date)}
                        </span>
                        {submittedTime && (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 className="size-3.5" />
                            Submitted at {submittedTime}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {item.hours_worked != null && item.hours_worked !== "" && (
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                            {item.hours_worked}h worked
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadPdf([item], "Single Report")
                          }
                          aria-label={`Download PDF for ${formatDate(item.progress_date)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                        >
                          <FileDown className="size-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm font-semibold text-foreground">
                      {item.work_summary}
                    </p>

                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {item.completed_work && (
                        <p>
                          <span className="font-medium text-foreground">
                            Completed:
                          </span>{" "}
                          {item.completed_work}
                        </p>
                      )}
                      {item.pending_work && (
                        <p>
                          <span className="font-medium text-foreground">
                            Pending:
                          </span>{" "}
                          {item.pending_work}
                        </p>
                      )}
                      {item.blockers && (
                        <p>
                          <span className="font-medium text-foreground">
                            Blockers:
                          </span>{" "}
                          {item.blockers}
                        </p>
                      )}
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
