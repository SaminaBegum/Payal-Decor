import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getAuthToken } from "@/lib/auth";
import {
  Bell,
  Calendar,
  MessageSquare,
  Clock,
  Video,
  MapPin,
  User,
  Check,
  CheckCheck,
  Send,
  Plus,
  Building2,
  AlertCircle,
  FileText,
  DollarSign,
  Truck,
  Phone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useHeaderSummary, timeAgo, getUrgency } from "@/hooks/useHeaderSummary";

/* ------------------------------------------------------------------ */
/* Types (shapes returned by /api/header/*)                            */
/* ------------------------------------------------------------------ */

export interface ClientMeeting {
  id: number;
  title: string;
  clientName: string;
  clientCompany: string;
  clientRole: string;
  phone?: string;
  scheduledAt: string; // ISO
  endAt?: string | null;
  type: "Site Visit" | "Design Review" | "Commercial" | "Factory Inspection";
  location: string;
  isVirtual: boolean;
  meetingLink?: string;
  agenda: string;
  status: "Scheduled by Client" | "Confirmed" | "Completed" | "Rescheduled";
}

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  category: "alert" | "sales" | "production" | "payment" | "meeting";
  read: boolean;
  actionText?: string | null;
  actionUrl?: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  sender: "client" | "user";
  text: string;
  createdAt: string;
}

export interface ConversationThread {
  id: number;
  clientName: string;
  clientCompany: string;
  avatarColor: string;
  unreadCount: number;
  lastMessage: string;
  lastAt: string | null;
  phone?: string;
  leadId?: string | null;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");

/** Date -> value for <input type="datetime-local"> (local time) */
const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const nextHour = () => {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return toLocalInput(d);
};

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

const fmtMeetingDate = (iso: string) => {
  const label = new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const urgency = getUrgency(iso);
  return urgency === "today" ? `Today, ${label}` : urgency === "tomorrow" ? `Tomorrow, ${label}` : label;
};

const fmtMeetingTime = (m: ClientMeeting) =>
  m.endAt ? `${fmtTime(m.scheduledAt)} – ${fmtTime(m.endAt)}` : fmtTime(m.scheduledAt);

/* ------------------------------------------------------------------ */
/* HeaderActions: Calendar, Notifications, Messages (live API data)    */
/* ------------------------------------------------------------------ */

const waLink = (phone: string, text: string) => {
  let n = phone.replace(/[^0-9]/g, "").replace(/^0+/, "");
  if (!n) return "";
  if (n.length === 10) n = `91${n}`;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

export function HeaderActions({
  calendarOpenOverride,
  onCalendarOpenChange,
}: {
  calendarOpenOverride?: boolean;
  onCalendarOpenChange?: (open: boolean) => void;
}) {
  const {
    notifications,
    meetings,
    threads,
    messages,
    activeThreadId,
    unreadNotifCount: headerUnreadNotifCount,
    totalUnreadMessages,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications,
    addMeeting,
    updateMeetingStatus,
    openThread,
    closeThread,
    sendMessage,
    refresh,
  } = useHeaderSummary();

  // Calendar open state (controlled or internal)
  const [internalCalendarOpen, setInternalCalendarOpen] = useState(false);
  const isCalendarOpen = calendarOpenOverride !== undefined ? calendarOpenOverride : internalCalendarOpen;
  const setCalendarOpen = onCalendarOpenChange || setInternalCalendarOpen;

  useEffect(() => {
    const handler = () => setCalendarOpen(true);
    window.addEventListener("open-client-calendar", handler);
    return () => window.removeEventListener("open-client-calendar", handler);
  }, [setCalendarOpen]);

  const [meetingFilter, setMeetingFilter] = useState<"all" | "today" | "upcoming">("all");
  const [showScheduleForm, setShowScheduleForm] = useState(false);

  // New meeting form state
  const [newTitle, setNewTitle] = useState("");
  const [newClient, setNewClient] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newDate, setNewDate] = useState(nextHour());
  const [newType, setNewType] = useState<ClientMeeting["type"]>("Site Visit");
  const [newLocation, setNewLocation] = useState("");
  const [newAgenda, setNewAgenda] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [replyInput, setReplyInput] = useState("");
  const [sending, setSending] = useState(false);
  const [logAsClient, setLogAsClient] = useState(false);

  // CRM "chat" button fires this event to open a lead's thread
  useEffect(() => {
    const handler = async (e: Event) => {
      const threadId = (e as CustomEvent<{ threadId: number }>).detail?.threadId;
      if (!threadId) return;
      await refresh();
      await openThread(threadId);
    };
    window.addEventListener("open-client-chat", handler);
    return () => window.removeEventListener("open-client-chat", handler);
  }, [refresh, openThread]);

  // Auto-scroll chat to the newest message
  const chatEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeThreadId]);

  const withUrgency = meetings.map((m: ClientMeeting) => ({ ...m, urgency: getUrgency(m.scheduledAt) }));
  const todayCount = withUrgency.filter((m) => m.urgency === "today").length;
  const filteredMeetings = withUrgency.filter((m) => {
    if (meetingFilter === "today") return m.urgency === "today";
    if (meetingFilter === "upcoming") return m.urgency !== "today";
    return true;
  });

  const handleNotificationClick = (n: AppNotification) => {
    if (!n.read) markNotificationRead(n.id);
    if (n.category === "meeting") setCalendarOpen(true);
    else if (n.actionUrl) navigate(n.actionUrl);
  };

  const handleAddMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newClient.trim() || !newDate) return;

    const loc = newLocation.trim();
    const isLink = /^https?:\/\//i.test(loc);

    setSaving(true);
    setFormError("");
    try {
      await addMeeting({
        title: newTitle.trim(),
        clientName: newClient.trim(),
        clientCompany: newCompany.trim() || "Client Direct",
        scheduledAt: new Date(newDate).toISOString(),
        type: newType,
        location: isLink ? "Online meeting" : loc || "Payal Decor HQ",
        isVirtual: isLink,
        meetingLink: isLink ? loc : undefined,
        agenda: newAgenda.trim() || "Client modular furniture discussion.",
      });
      setShowScheduleForm(false);
      setNewTitle("");
      setNewClient("");
      setNewCompany("");
      setNewLocation("");
      setNewAgenda("");
      setNewDate(nextHour());
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save meeting");
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, status: string) => {
    try {
      await updateMeetingStatus(id, status);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update meeting");
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyInput.trim();
    if (!text || activeThreadId === null || sending) return;

    setSending(true);
    try {
      await sendMessage(text, logAsClient ? "client" : "user");
      setReplyInput("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const activeThread = threads.find((t: ConversationThread) => t.id === activeThreadId);

  // WhatsApp link with the typed reply prefilled; clicking also saves it as a staff message
  const waHref =
    activeThread?.phone && replyInput.trim() ? waLink(activeThread.phone, replyInput.trim()) : "";

  const handleWhatsAppSend = () => {
    const text = replyInput.trim();
    if (!text) return;
    sendMessage(text, "user").catch(() => { });
    setReplyInput("");
  };

  // Employee portal: bell shows the employee's own unread count
  const routeLoc = useLocation();
  const navigate = useNavigate();
  const isEmployee = routeLoc.pathname.startsWith("/employee");
  const [employeeUnread, setEmployeeUnread] = useState(0);
  const unreadNotifCount = isEmployee ? employeeUnread : headerUnreadNotifCount;

  useEffect(() => {
    if (!isEmployee) return;
    const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
    let cancelled = false;
    const load = async () => {
      try {
        const token = getAuthToken();
        if (!token) return;
        const res = await fetch(`${apiBase}/notifications/unread-count`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && data.success) setEmployeeUnread(Number(data.unreadCount) || 0);
      } catch {
        /* ignore */
      }
    };
    load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("employee-notifications-changed", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("employee-notifications-changed", load);
    };
  }, [isEmployee, routeLoc.pathname]);

  return (
    <>
      <div className="flex items-center gap-1">
        {/* ========================================================= */}
        {/* 1. NOTIFICATIONS (BELL) POPOVER                            */}
        {/* ========================================================= */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              title="Notifications" onClick={isEmployee ? (e) => { e.preventDefault(); navigate("/employee-notifications"); } : undefined}
              className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer focus:outline-none"
            >
              <Bell className="size-5" />
              {unreadNotifCount > 0 && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground animate-in zoom-in-50">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[360px] p-0 shadow-lg border border-border bg-card rounded-xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Notifications</h3>
                {unreadNotifCount > 0 && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                    {unreadNotifCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {unreadNotifCount > 0 && (
                  <button
                    onClick={() => markAllNotificationsRead()}
                    className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  >
                    <CheckCheck className="size-3" />
                    Mark all read
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    onClick={() => {
                      if (window.confirm("Delete all notifications? This removes them for everyone.")) {
                        clearNotifications("all");
                      }
                    }}
                    className="flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline cursor-pointer"
                  >
                    <Trash2 className="size-3" />
                    Clear all
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[360px] overflow-y-auto divide-y divide-border/60">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">No notifications</div>
              ) : (
                notifications.map((notif: AppNotification) => (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={cn(
                      "flex items-start gap-3 p-3.5 transition-colors cursor-pointer",
                      notif.read ? "bg-card opacity-80 hover:bg-muted/40" : "bg-primary/5 hover:bg-primary/10",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-lg text-xs shadow-xs",
                        notif.category === "meeting" && "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
                        notif.category === "alert" && "bg-destructive/15 text-destructive",
                        notif.category === "sales" && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
                        notif.category === "payment" && "bg-amber-500/15 text-amber-600 dark:text-amber-400",
                        notif.category === "production" && "bg-blue-500/15 text-blue-600 dark:text-blue-400",
                      )}
                    >
                      {notif.category === "meeting" && <Calendar className="size-4" />}
                      {notif.category === "alert" && <AlertCircle className="size-4" />}
                      {notif.category === "sales" && <FileText className="size-4" />}
                      {notif.category === "payment" && <DollarSign className="size-4" />}
                      {notif.category === "production" && <Truck className="size-4" />}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p
                          className={cn(
                            "text-xs leading-tight font-semibold",
                            notif.read ? "text-foreground" : "text-primary",
                          )}
                        >
                          {notif.title}
                        </p>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="text-[10px] text-muted-foreground">
                            {timeAgo(notif.createdAt)}
                          </span>
                          <button
                            type="button"
                            title="Delete notification"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNotification(notif.id);
                            }}
                            className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">{notif.message}</p>
                      {notif.actionText && (
                        <span className="mt-1.5 inline-block text-[11px] font-semibold text-primary hover:underline">
                          {notif.actionText} →
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* ========================================================= */}
        {/* 2. CALENDAR (SCHEDULED CLIENT MEETINGS) BUTTON             */}
        {/* ========================================================= */}
        <button
          onClick={() => setCalendarOpen(true)}
          title="Client Meetings Calendar"
          className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer focus:outline-none"
        >
          <Calendar className="size-5" />
          {meetings.length > 0 && (
            <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground animate-in zoom-in-50">
              {meetings.length}
            </span>
          )}
        </button>

        {/* ========================================================= */}
        {/* 3. MESSAGES POPOVER                                        */}
        {/* ========================================================= */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              title="Client Messages"
              className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer focus:outline-none"
            >
              <MessageSquare className="size-5" />
              {totalUnreadMessages > 0 && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground animate-in zoom-in-50">
                  {totalUnreadMessages}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[360px] p-0 shadow-lg border border-border bg-card rounded-xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Client Messages</h3>
                {totalUnreadMessages > 0 && (
                  <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                    {totalUnreadMessages} unread
                  </span>
                )}
              </div>
            </div>

            <div className="max-h-[360px] overflow-y-auto divide-y divide-border/60">
              {threads.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">No conversations yet</div>
              ) : (
                threads.map((thread: ConversationThread) => (
                  <div
                    key={thread.id}
                    onClick={() => openThread(thread.id)}
                    className={cn(
                      "flex items-start gap-3 p-3.5 transition-colors cursor-pointer",
                      thread.unreadCount > 0 ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/50",
                    )}
                  >
                    <div
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-xs",
                        thread.avatarColor,
                      )}
                    >
                      {thread.clientName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-semibold text-foreground">{thread.clientName}</p>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {thread.lastAt ? timeAgo(thread.lastAt) : ""}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate">{thread.clientCompany}</p>
                      <p
                        className={cn(
                          "mt-1 text-xs truncate",
                          thread.unreadCount > 0 ? "font-semibold text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {thread.lastMessage}
                      </p>
                    </div>
                    {thread.unreadCount > 0 && (
                      <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                        {thread.unreadCount}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* ========================================================= */}
      {/* FULL CLIENT MEETINGS CALENDAR MODAL                        */}
      {/* ========================================================= */}
      <Dialog open={isCalendarOpen} onOpenChange={setCalendarOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <div className="flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="border-b border-border bg-gradient-to-r from-card via-muted/20 to-card px-6 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary shadow-xs">
                    <Calendar className="size-5" />
                  </span>
                  <div>
                    <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                      Client Meetings & Site Appointments
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Scheduled client consultations, site measurements, and project reviews
                    </DialogDescription>
                  </div>
                </div>

                <button
                  onClick={() => setShowScheduleForm(!showScheduleForm)}
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  <span>{showScheduleForm ? "Back to Meetings" : "Schedule Meeting"}</span>
                </button>
              </div>

              {/* Filters */}
              {!showScheduleForm && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["all", `All Meetings (${meetings.length})`],
                      ["today", `Today (${todayCount})`],
                      ["upcoming", `Upcoming (${meetings.length - todayCount})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setMeetingFilter(key)}
                      className={cn(
                        "rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                        meetingFilter === key
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {showScheduleForm ? (
                <form onSubmit={handleAddMeeting} className="space-y-4 max-w-xl mx-auto">
                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-primary flex items-center gap-2">
                    <Sparkles className="size-4 shrink-0" />
                    <span>Schedule a new client appointment or site measurement session.</span>
                  </div>

                  {formError && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                      {formError}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Meeting Title</label>
                    <input
                      required
                      placeholder="e.g. Workstation Layout & Material Approval"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">Client Name</label>
                      <input
                        required
                        placeholder="e.g. Amit Sharma"
                        value={newClient}
                        onChange={(e) => setNewClient(e.target.value)}
                        className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">Company Name</label>
                      <input
                        placeholder="e.g. Skyline Corp"
                        value={newCompany}
                        onChange={(e) => setNewCompany(e.target.value)}
                        className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">Date & Time</label>
                      <input
                        required
                        type="datetime-local"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">Meeting Type</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as ClientMeeting["type"])}
                        className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        <option value="Site Visit">Site Visit & Measurement</option>
                        <option value="Design Review">Design & Finish Review</option>
                        <option value="Commercial">Commercial & Quotation</option>
                        <option value="Factory Inspection">Factory Inspection</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Location / Meeting Link</label>
                    <input
                      placeholder="e.g. Skyline Towers, 4th Floor or Google Meet link"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Agenda / Notes</label>
                    <textarea
                      rows={2}
                      placeholder="Discuss 120 workstations, partition edge-banding, and timeline..."
                      value={newAgenda}
                      onChange={(e) => setNewAgenda(e.target.value)}
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowScheduleForm(false)}
                      className="rounded-lg border border-border px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Save Meeting"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  {filteredMeetings.length === 0 && (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      No meetings to show.
                    </div>
                  )}

                  {filteredMeetings.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        "rounded-xl border p-4.5 transition-all duration-200 hover:shadow-md",
                        m.urgency === "today"
                          ? "border-primary/40 bg-gradient-to-r from-primary/5 via-card to-card"
                          : "border-border/80 bg-card hover:border-border",
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                              <Sparkles className="size-3" />
                              {m.status}
                            </span>
                            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                              {m.type}
                            </span>
                            {m.urgency === "today" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-bold text-destructive">
                                <Clock className="size-3" />
                                Today
                              </span>
                            )}
                          </div>

                          <h4 className="mt-2 text-base font-bold tracking-tight text-foreground">{m.title}</h4>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1.5 font-medium text-foreground">
                              <User className="size-3.5 text-primary" />
                              {m.clientName}
                              {m.clientRole ? ` (${m.clientRole})` : ""}
                            </span>
                            {m.clientCompany && (
                              <span className="flex items-center gap-1.5">
                                <Building2 className="size-3.5 text-muted-foreground" />
                                {m.clientCompany}
                              </span>
                            )}
                            <span className="flex items-center gap-1.5">
                              <Clock className="size-3.5 text-muted-foreground" />
                              {fmtMeetingDate(m.scheduledAt)} • {fmtMeetingTime(m)}
                            </span>
                            {m.phone && (
                              <span className="flex items-center gap-1.5">
                                <Phone className="size-3.5 text-muted-foreground" />
                                {m.phone}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {m.isVirtual ? (
                              <Video className="size-3.5 text-indigo-500 shrink-0" />
                            ) : (
                              <MapPin className="size-3.5 text-emerald-500 shrink-0" />
                            )}
                            <span className="truncate">{m.location}</span>
                          </div>

                          {m.agenda && (
                            <p className="mt-2 rounded-lg bg-muted/50 p-2.5 text-xs text-foreground/90">
                              <span className="font-semibold text-foreground">Agenda: </span>
                              {m.agenda}
                            </p>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex sm:flex-col items-center gap-2 shrink-0">
                          {m.meetingLink && (
                            <a
                              href={m.meetingLink}
                              target="_blank"
                              rel="noreferrer"
                              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors"
                            >
                              <Video className="size-3.5" />
                              <span>Join Call</span>
                            </a>
                          )}
                          {m.status !== "Confirmed" && (
                            <button
                              onClick={() => handleStatus(m.id, "Confirmed")}
                              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors cursor-pointer"
                            >
                              <Check className="size-3.5" />
                              <span>Confirm</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleStatus(m.id, "Rescheduled")}
                            disabled={m.status === "Rescheduled"}
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <span>Reschedule</span>
                          </button>
                          <button
                            onClick={() => handleStatus(m.id, "Completed")}
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          >
                            <span>Mark Done</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* DIRECT CHAT CONVERSATION POPUP DIALOG                      */}
      {/* ========================================================= */}
      {activeThread && (
        <Dialog open onOpenChange={(open) => !open && closeThread()}>
          <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <DialogTitle className="sr-only">Chat with {activeThread.clientName}</DialogTitle>
            <DialogDescription className="sr-only">Client conversation</DialogDescription>

            {/* Chat Header */}
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "grid size-9 place-items-center rounded-full text-xs font-bold text-white shadow-xs",
                    activeThread.avatarColor,
                  )}
                >
                  {activeThread.clientName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-foreground leading-tight">{activeThread.clientName}</h4>
                  <p className="text-[11px] text-muted-foreground">{activeThread.clientCompany}</p>
                </div>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="h-[320px] overflow-y-auto p-4 space-y-3 bg-muted/10">
              {messages.map((msg: ChatMessage) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col max-w-[80%]",
                    msg.sender === "user" ? "ml-auto items-end" : "items-start",
                  )}
                >
                  <div
                    className={cn(
                      "rounded-2xl px-3.5 py-2 text-xs shadow-xs",
                      msg.sender === "user"
                        ? "bg-primary text-primary-foreground rounded-br-xs"
                        : "bg-card border border-border text-foreground rounded-bl-xs",
                    )}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-muted-foreground mt-0.5 px-1">{fmtTime(msg.createdAt)}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <form onSubmit={handleSendReply} className="space-y-2 border-t border-border p-3 bg-card">
              <div className="flex items-center gap-2">
                <input
                  placeholder={
                    logAsClient
                      ? `Paste what ${activeThread.clientName} said...`
                      : `Reply to ${activeThread.clientName}...`
                  }
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs outline-none focus:border-primary focus:bg-card"
                />
                {!logAsClient && waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsAppSend}
                    title="Send this reply on WhatsApp (and save it here)"
                    className="grid size-8 place-items-center rounded-lg bg-green-600 text-white shadow-xs hover:bg-green-700 transition-colors"
                  >
                    <MessageSquare className="size-4" />
                  </a>
                )}
                <button
                  type="submit"
                  disabled={!replyInput.trim() || sending}
                  title={logAsClient ? "Save client's reply" : "Save message in this chat only"}
                  className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-xs disabled:opacity-50 hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  <Send className="size-4" />
                </button>
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                <input
                  type="checkbox"
                  checked={logAsClient}
                  onChange={(e) => setLogAsClient(e.target.checked)}
                />
                Log as client's reply (what they said on WhatsApp or a call)
              </label>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}