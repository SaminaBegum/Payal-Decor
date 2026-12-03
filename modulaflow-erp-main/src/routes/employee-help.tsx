import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Mail,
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
};

const CATEGORIES = ["General", "Login / Account", "Attendance", "Leaves", "Tasks / Projects", "Other"];
const PRIORITIES = ["Low", "Medium", "High"];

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

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/support/tickets");
      setTickets(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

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
      setSuccess(data.message || "Ticket submitted.");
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
              onClick={loadTickets}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <RefreshCw className="size-4" />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="mt-6 flex justify-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : tickets.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">You have not raised any tickets yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {tickets.map((t) => (
                <li key={t.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">#{t.id} {t.subject}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(t.status)}`}>
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.category} · {t.priority} priority · {formatDate(t.created_at)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{t.description}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </EmployeeShell>
  );
}
