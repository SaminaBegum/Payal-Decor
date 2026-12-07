import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  FileText,
  RefreshCw,
  Search,
  UserRound,
  X,
} from "lucide-react";

import { ManagerShell } from "@/components/erp/ManagerShell";
import { getAuthToken } from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

type LeaveApplication = {
  id: string;
  full_name: string;
  email: string;
  department: string;
  designation?: string;
  leave_type: string;
  is_paid?: boolean;
  reason?: string;
  start_date: string;
  end_date: string;
  total_days?: number | string;
  duration?: number | string;
  status: LeaveStatus;
  admin_remarks?: string | null;
  reviewer_name?: string | null;
  created_at?: string;
};

type LeaveResponse = {
  success: boolean;
  department: string;
  count: number;
  leaves: LeaveApplication[];
  message?: string;
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getDuration = (leave: LeaveApplication) => {
  const days = Number(leave.total_days ?? leave.duration ?? 0);
  return days > 0 ? `${days} day${days === 1 ? "" : "s"}` : "—";
};

const statusStyle = (status: LeaveStatus) => {
  switch (status) {
    case "Approved":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Rejected":
      return "bg-red-50 text-red-700 border-red-200";
    case "Cancelled":
      return "bg-slate-100 text-slate-600 border-slate-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
};

export default function ManagerLeavesPage() {
  const [leaves, setLeaves] = useState<LeaveApplication[]>([]);
  const [department, setDepartment] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedLeave, setSelectedLeave] = useState<LeaveApplication | null>(null);

  const fetchLeaves = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch(`${API_BASE}/manager/leaves`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data: LeaveResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load leave requests.");
      }

      setLeaves(Array.isArray(data.leaves) ? data.leaves : []);
      setDepartment(data.department || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load leave requests."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchLeaves();
  }, [fetchLeaves]);

  const counts = useMemo(
    () => ({
      total: leaves.length,
      pending: leaves.filter((leave) => leave.status === "Pending").length,
      approved: leaves.filter((leave) => leave.status === "Approved").length,
      rejected: leaves.filter((leave) => leave.status === "Rejected").length,
    }),
    [leaves]
  );

  const filteredLeaves = useMemo(() => {
    const query = search.trim().toLowerCase();

    return leaves.filter((leave) => {
      const matchesStatus = filter === "All" || leave.status === filter;
      const matchesSearch =
        !query ||
        [
          leave.full_name,
          leave.email,
          leave.leave_type,
          leave.department,
          leave.designation || "",
          leave.reason || "",
        ].some((value) => value.toLowerCase().includes(query));

      return matchesStatus && matchesSearch;
    });
  }, [leaves, filter, search]);

  const summaryCards = [
    {
      label: "Total Requests",
      value: counts.total,
      icon: FileText,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Pending",
      value: counts.pending,
      icon: Clock3,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Approved",
      value: counts.approved,
      icon: CalendarDays,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Rejected",
      value: counts.rejected,
      icon: FileText,
      color: "text-red-600 bg-red-50",
    },
  ];

  return (
    <ManagerShell title="Leave Requests">
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-800">
              Department Leave Requests
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View leave applications submitted by employees in your department.
            </p>
            {department && (
              <p className="mt-2 text-sm font-medium text-indigo-600">
                Department: {department}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void fetchLeaves(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{card.label}</p>
                    <p className="mt-2 text-2xl font-semibold text-slate-800">
                      {card.value}
                    </p>
                  </div>
                  <div className={`rounded-lg p-3 ${card.color}`}>
                    <Icon size={20} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {["All", "Pending", "Approved", "Rejected", "Cancelled"].map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFilter(status)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      filter === status
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {status}
                  </button>
                )
              )}
            </div>

            <div className="relative w-full lg:max-w-xs">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee or leave type..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
              <RefreshCw size={18} className="animate-spin" />
              Loading department leave requests...
            </div>
          ) : filteredLeaves.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <FileText className="mx-auto text-slate-300" size={36} />
              <p className="mt-3 font-medium text-slate-700">
                No leave requests found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try changing the status filter or search term.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Employee</th>
                      <th className="px-5 py-3 font-semibold">Leave Type</th>
                      <th className="px-5 py-3 font-semibold">Duration</th>
                      <th className="px-5 py-3 font-semibold">Date Range</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLeaves.map((leave) => (
                      <tr key={leave.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {leave.full_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {leave.email}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-700">
                          {leave.leave_type}
                        </td>
                        <td className="px-5 py-4 text-slate-700">
                          {getDuration(leave)}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {formatDate(leave.start_date)} – {formatDate(leave.end_date)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyle(leave.status)}`}
                          >
                            {leave.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLeave(leave)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 p-4 md:hidden">
                {filteredLeaves.map((leave) => (
                  <div
                    key={leave.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-800">
                          {leave.full_name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {leave.email}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-1 text-xs font-medium ${statusStyle(leave.status)}`}
                      >
                        {leave.status}
                      </span>
                    </div>
                    <div className="mt-4 space-y-2 text-sm text-slate-600">
                      <p>{leave.leave_type} · {getDuration(leave)}</p>
                      <p>
                        {formatDate(leave.start_date)} – {formatDate(leave.end_date)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedLeave(leave)}
                      className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filteredLeaves.length} of {leaves.length} department leave requests.
          </div>
        </div>

        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          This page is view-only. Leave approval and rejection are managed by Admin.
        </div>
      </div>

      {selectedLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedLeave(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manager-leave-details-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2
                  id="manager-leave-details-title"
                  className="text-lg font-semibold text-slate-800"
                >
                  Leave Request Details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Read-only department application
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeave(null)}
                aria-label="Close details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-indigo-50 p-3 text-indigo-600">
                    <UserRound size={21} />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">
                      {selectedLeave.full_name}
                    </p>
                    <p className="text-sm text-slate-500">
                      {selectedLeave.email}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${statusStyle(selectedLeave.status)}`}
                >
                  {selectedLeave.status}
                </span>
              </div>

              <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Department</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {selectedLeave.department}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Designation</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {selectedLeave.designation || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Leave Type</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {selectedLeave.leave_type}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Paid Leave</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {selectedLeave.is_paid === undefined
                      ? "—"
                      : selectedLeave.is_paid
                        ? "Yes"
                        : "No"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Start Date</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {formatDate(selectedLeave.start_date)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">End Date</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {formatDate(selectedLeave.end_date)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {getDuration(selectedLeave)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Applied On</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {formatDate(selectedLeave.created_at)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700">Reason</p>
                <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 p-4 text-sm leading-6 text-slate-600">
                  {selectedLeave.reason || "No reason provided."}
                </p>
              </div>

              {selectedLeave.admin_remarks && (
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Admin Remarks
                  </p>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 p-4 text-sm leading-6 text-slate-600">
                    {selectedLeave.admin_remarks}
                  </p>
                  {selectedLeave.reviewer_name && (
                    <p className="mt-2 text-xs text-slate-500">
                      Reviewed by {selectedLeave.reviewer_name}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedLeave(null)}
                className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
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
