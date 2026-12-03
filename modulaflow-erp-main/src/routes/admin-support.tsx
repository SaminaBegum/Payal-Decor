import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Inbox,
  LifeBuoy,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";

import { AppShell } from "@/components/erp/AppShell";
import { getAuthToken } from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const STATUSES = ["Open", "In Progress", "Resolved", "Closed"];
const PRIORITIES = ["Low", "Medium", "High"];

interface AdminTicket {
  id: number;
  user_id: string;
  employee_name?: string | null;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
  updated_at?: string;
  reply_count?: number;
}

interface Reply {
  id: number;
  is_admin: boolean;
  message: string;
  created_at: string;
}

const formatDate = (value?: string) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusClass = (status: string) => {
  const s = status.toLowerCase();
  if (s === "resolved" || s === "closed") return "bg-emerald-50 text-emerald-700";
  if (s === "in progress") return "bg-amber-50 text-amber-700";
  return "bg-sky-50 text-sky-700";
};

const priorityClass = (priority: string) => {
  const p = priority.toLowerCase();
  if (p === "high") return "bg-red-50 text-red-700";
  if (p === "low") return "bg-slate-100 text-slate-600";
  return "bg-orange-50 text-orange-700";
};

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState<AdminTicket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const apiRequest = useCallback(async (endpoint: string, options: RequestInit = {}) => {
    const token = getAuthToken();
    if (!token) throw new Error("Your session has expired. Please log in again.");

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
  }, []);

  const loadTickets = useCallback(
    async (showSpinner = true) => {
      try {
        if (showSpinner) setLoading(true);
        setError("");
        const data = await apiRequest("/support/admin/tickets");
        const rows: AdminTicket[] = data.data || [];
        setTickets(rows);
        setSelected((prev) => (prev ? rows.find((x) => x.id === prev.id) || prev : prev));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load tickets");
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [apiRequest],
  );

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const loadReplies = useCallback(
    async (id: number) => {
      try {
        setRepliesLoading(true);
        const data = await apiRequest(`/support/admin/tickets/${id}`);
        setReplies(data.data?.replies || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load conversation");
      } finally {
        setRepliesLoading(false);
      }
    },
    [apiRequest],
  );

  const openTicket = (ticket: AdminTicket) => {
    setSelected(ticket);
    setReplies([]);
    setReplyText("");
    setSuccess("");
    loadReplies(ticket.id);
  };

  const closeModal = () => {
    setSelected(null);
    setReplies([]);
    setReplyText("");
  };

  const changeStatus = async (status: string) => {
    if (!selected || status === selected.status) return;
    try {
      setStatusBusy(true);
      setError("");
      await apiRequest(`/support/admin/tickets/${selected.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSuccess(`Ticket #${selected.id} marked as ${status}.`);
      await loadTickets(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setStatusBusy(false);
    }
  };

  const sendReply = async () => {
    if (!selected) return;
    if (!replyText.trim()) {
      setError("Please type a message before sending.");
      return;
    }
    try {
      setReplyBusy(true);
      setError("");
      await apiRequest(`/support/admin/tickets/${selected.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: replyText }),
      });
      setReplyText("");
      setSuccess(`Reply sent on ticket #${selected.id}.`);
      await loadReplies(selected.id);
      await loadTickets(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply");
    } finally {
      setReplyBusy(false);
    }
  };

  const counts = useMemo(
    () => ({
      total: tickets.length,
      open: tickets.filter((t) => t.status === "Open").length,
      progress: tickets.filter((t) => t.status === "In Progress").length,
      resolved: tickets.filter((t) => t.status === "Resolved" || t.status === "Closed").length,
    }),
    [tickets],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (priorityFilter !== "All" && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.subject.toLowerCase().includes(q) ||
        (t.employee_name || "").toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        String(t.id) === q.replace("#", "")
      );
    });
  }, [tickets, statusFilter, priorityFilter, search]);

  const selectClass =
    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-200";

  return (
    <AppShell>
      <div className="min-h-screen bg-slate-50/70 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1500px] space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
                <LifeBuoy size={17} />
                Admin
              </div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Support Tickets</h1>
              <p className="mt-1 text-sm text-slate-500">
                View employee tickets, reply and update their status.
              </p>
            </div>
            <button
              onClick={() => loadTickets()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <CheckCircle2 className="size-4 shrink-0" />
              {success}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SummaryCard label="Total tickets" value={counts.total} icon={<Inbox size={18} />} color="indigo" />
            <SummaryCard label="Open" value={counts.open} icon={<AlertCircle size={18} />} color="sky" />
            <SummaryCard label="In progress" value={counts.progress} icon={<Clock3 size={18} />} color="amber" />
            <SummaryCard label="Resolved / Closed" value={counts.resolved} icon={<CheckCircle2 size={18} />} color="emerald" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by employee, subject, category or ticket number"
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <select className={selectClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select className={selectClass} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="All">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="size-6 animate-spin text-slate-400" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                {tickets.length === 0 ? "No support tickets have been raised yet." : "No tickets match these filters."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Ticket</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Replies</th>
                      <th className="px-4 py-3">Raised on</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((t) => (
                      <tr key={t.id} onClick={() => openTicket(t)} className="cursor-pointer hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          #{t.id} {t.subject}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{t.employee_name || "Employee"}</td>
                        <td className="px-4 py-3 text-slate-600">{t.category}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityClass(t.priority)}`}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(t.status)}`}>
                            {t.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare size={14} />
                            {t.reply_count ?? 0}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">{formatDate(t.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Ticket #{selected.id} {"\u00B7"} {selected.employee_name || "Employee"}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{selected.subject}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selected.category} {"\u00B7"} {selected.priority} priority {"\u00B7"} {formatDate(selected.created_at)}
                </p>
              </div>
              <button onClick={closeModal} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="whitespace-pre-wrap">{selected.description}</p>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-slate-700">Status</label>
                <select
                  className={selectClass}
                  value={selected.status}
                  disabled={statusBusy}
                  onChange={(e) => changeStatus(e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {statusBusy && <Loader2 className="size-4 animate-spin text-slate-400" />}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Conversation</h3>
                {repliesLoading ? (
                  <div className="flex justify-center py-3">
                    <Loader2 className="size-4 animate-spin text-slate-400" />
                  </div>
                ) : replies.length === 0 ? (
                  <p className="text-sm text-slate-500">No replies yet.</p>
                ) : (
                  replies.map((r) => (
                    <div key={r.id} className={`flex ${r.is_admin ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                          r.is_admin ? "bg-indigo-50" : "bg-slate-100"
                        }`}
                      >
                        <p className="text-xs font-medium text-slate-500">
                          {r.is_admin ? "You (Admin)" : selected.employee_name || "Employee"} {"\u00B7"} {formatDate(r.created_at)}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-slate-800">{r.message}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 p-5">
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply to the employee"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  onClick={sendReply}
                  disabled={replyBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {replyBusy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Send reply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: "indigo" | "sky" | "amber" | "emerald";
}) {
  const styles = {
    indigo: "bg-indigo-50 text-indigo-600",
    sky: "bg-sky-50 text-sky-600",
    amber: "bg-amber-50 text-amber-600",
    emerald: "bg-emerald-50 text-emerald-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
        <div className={`rounded-xl p-2 ${styles[color]}`}>{icon}</div>
      </div>
      <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">{value}</p>
    </div>
  );
}