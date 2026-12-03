import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  RefreshCw,
} from "lucide-react";

import { EmployeeShell } from "@/components/erp/EmployeeShell";
import { getAuthToken } from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

type Ticket = {
  id: number;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
  reply_count?: number;
};

type Reply = {
  id: number;
  is_admin: boolean;
  message: string;
  created_at: string;
};

const CATEGORIES = ["General", "Login / Account", "Attendance", "Leaves", "Tasks / Projects", "Other"];
const PRIORITIES = ["Low", "Medium", "High"];
const STATUS_TABS = ["All", "Open", "In Progress", "Resolved", "Closed"];

const FAQS = [
  {
    q: "How do I apply for a leave?",
    a: "Open My Leaves, choose the leave type and dates, add a reason and submit. You can track the status on the same page.",
  },
  {
    q: "How do I mark my attendance?",
    a: "Open My Attendance and use the check-in and check-out buttons. Your monthly record is shown on that page.",
  },
  {
    q: "I forgot my password. What should I do?",
    a: "Raise a ticket under Login / Account or contact your admin to reset it.",
  },
  {
    q: "How do I update my daily progress?",
    a: "Open Daily Progress or My Tasks and update the status of your work for the day.",
  },
];

const formatDate = (value?: string) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const statusClass = (status: string) => {
  const s = status.toLowerCase();
  if (s === "resolved" || s === "closed") return "bg-emerald-50 text-emerald-700";
  if (s === "in progress") return "bg-amber-50 text-amber-700";
  return "bg-sky-50 text-sky-700";
};

export default function EmployeeHelp() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState("Medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");
  const [openId, setOpenId] = useState<number | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);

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

  const loadTickets = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      setError("");
      const data = await apiRequest("/support/tickets");
      setTickets(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const loadReplies = useCallback(async (id: number) => {
    try {
      setRepliesLoading(true);
      const data = await apiRequest(`/support/tickets/${id}`);
      setReplies(data.data?.replies || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversation");
    } finally {
      setRepliesLoading(false);
    }
  }, [apiRequest]);

  const [searchParams, setSearchParams] = useSearchParams();
  const ticketParam = Number(searchParams.get("ticket")) || null;

  // Opened from a notification: /employee-help?ticket=3 -> open that ticket
  useEffect(() => {
    if (!ticketParam || loading) return;
    if (!tickets.some((t) => t.id === ticketParam)) return;
    setStatusFilter("All");
    setOpenId(ticketParam);
    setReplies([]);
    setReplyText("");
    loadReplies(ticketParam);
    setSearchParams({}, { replace: true });
    window.setTimeout(() => {
      document.getElementById(`ticket-${ticketParam}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
  }, [ticketParam, loading, tickets, loadReplies, setSearchParams]);

  const toggleTicket = (id: number) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setReplies([]);
    setReplyText("");
    loadReplies(id);
  };

  const sendReply = async (id: number) => {
    if (!replyText.trim()) {
      setError("Please type a message before sending.");
      return;
    }
    try {
      setReplyBusy(true);
      setError("");
      await apiRequest(`/support/tickets/${id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: replyText }),
      });
      setReplyText("");
      await loadReplies(id);
      await loadTickets(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply");
    } finally {
      setReplyBusy(false);
    }
  };

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!subject.trim() || !description.trim()) {
      setError("Please enter a subject and a description.");
      return;
    }

    try {
      setBusy(true);
      const data = await apiRequest("/support/tickets", {
        method: "POST",
        body: JSON.stringify({ category, priority, subject, description }),
      });
      const newId = data.data?.id;
      setSuccess(newId ? `Ticket #${newId} submitted.` : data.message || "Ticket submitted.");
      setSubject("");
      setDescription("");
      setPriority("Medium");
      setCategory(CATEGORIES[0]);
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit ticket");
    } finally {
      setBusy(false);
    }
  };

  const countFor = (tab: string) =>
    tab === "All" ? tickets.length : tickets.filter((t) => t.status === tab).length;

  const visibleTickets =
    statusFilter === "All" ? tickets : tickets.filter((t) => t.status === statusFilter);

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <EmployeeShell title="Help & Support">
      <div className="mx-auto max-w-5xl space-y-6">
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

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Frequently asked questions</h2>
          <div className="mt-4 divide-y divide-border">
            {FAQS.map((item, index) => (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium"
                >
                  {item.q}
                  <ChevronDown
                    className={`size-4 shrink-0 transition-transform ${openFaq === index ? "rotate-180" : ""}`}
                  />
                </button>
                {openFaq === index && (
                  <p className="pb-3 text-sm text-muted-foreground">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
            <h2 className="text-lg font-semibold">Raise a support ticket</h2>
            <form onSubmit={submitTicket} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Category</span>
                  <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Priority</span>
                  <select className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value)}>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Subject</span>
                <input
                  className={inputClass}
                  value={subject}
                  maxLength={200}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of the problem"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Description</span>
                <textarea
                  className={inputClass}
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue in detail"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Submit ticket
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Contact us</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              For urgent issues you can also write to us directly.
            </p>
            <a
              href="mailto:info@payaldecor.in"
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              <Mail className="size-4" />
              info@payaldecor.in
            </a>
          </section>
        </div>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">My tickets</h2>
            <button
              type="button"
              onClick={() => loadTickets()}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <RefreshCw className="size-4" />
              Refresh
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  statusFilter === tab
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:bg-muted"
                }`}
              >
                {tab} ({countFor(tab)})
              </button>
            ))}
          </div>

          {loading ? (
            <div className="mt-6 flex justify-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : tickets.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">You have not raised any tickets yet.</p>
          ) : visibleTickets.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No tickets with status "{statusFilter}".</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {visibleTickets.map((t) => (
                <li key={t.id} id={`ticket-${t.id}`} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">#{t.id} {t.subject}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(t.status)}`}>
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.category} {"\u00B7"} {t.priority} priority {"\u00B7"} {formatDate(t.created_at)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{t.description}</p>

                  <button
                    type="button"
                    onClick={() => toggleTicket(t.id)}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary"
                  >
                    <MessageSquare className="size-4" />
                    {openId === t.id ? "Hide conversation" : `Conversation (${t.reply_count ?? 0})`}
                  </button>

                  {openId === t.id && (
                    <div className="mt-3 space-y-3 border-t border-border pt-3">
                      {repliesLoading ? (
                        <div className="flex justify-center py-2">
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        </div>
                      ) : replies.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          No replies yet. Our team will respond here.
                        </p>
                      ) : (
                        replies.map((r) => (
                          <div key={r.id} className={`flex ${r.is_admin ? "justify-start" : "justify-end"}`}>
                            <div
                              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                                r.is_admin ? "bg-muted" : "bg-primary/10"
                              }`}
                            >
                              <p className="text-xs font-medium text-muted-foreground">
                                {r.is_admin ? "Support team" : "You"} {"\u00B7"} {formatDate(r.created_at)}
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">{r.message}</p>
                            </div>
                          </div>
                        ))
                      )}

                      {t.status === "Closed" ? (
                        <p className="text-xs text-muted-foreground">This ticket is closed.</p>
                      ) : (
                        <div className="space-y-2">
                          <textarea
                            className={inputClass}
                            rows={3}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a reply"
                          />
                          <button
                            type="button"
                            disabled={replyBusy}
                            onClick={() => sendReply(t.id)}
                            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-60"
                          >
                            {replyBusy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                            Send reply
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </EmployeeShell>
  );
}