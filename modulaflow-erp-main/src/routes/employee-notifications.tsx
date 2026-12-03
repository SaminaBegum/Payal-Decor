
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  Clock,
  Info,
  Megaphone,
  RefreshCw,
  Search,
  Trash2,
  CalendarDays,
  X,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { EmployeeShell } from "@/components/erp/EmployeeShell";
import { getAuthToken } from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

type NotificationType =
  | "task"
  | "leave"
  | "attendance"
  | "announcement"
  | "system";

type NotificationRecord = {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  link: string | null;
  created_at: string;
  read_at: string | null;
};

type NotificationResponse = {
  success: boolean;
  count?: number;
  notifications?: NotificationRecord[];
  unreadCount?: number;
  message?: string;
  updatedCount?: number;
};

type FilterType = "all" | "unread" | "read";

const formatDate = (value: string) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const notificationIcon = (type: NotificationType) => {
  switch (type) {
    case "task":
      return ClipboardList;
    case "leave":
      return CalendarDays;
    case "attendance":
      return Clock;
    case "announcement":
      return Megaphone;
    default:
      return Info;
  }
};

const notificationColor = (type: NotificationType) => {
  switch (type) {
    case "task":
      return "bg-blue-500/10 text-blue-600";
    case "leave":
      return "bg-emerald-500/10 text-emerald-600";
    case "attendance":
      return "bg-amber-500/10 text-amber-600";
    case "announcement":
      return "bg-purple-500/10 text-purple-600";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export default function EmployeeNotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [busyAll, setBusyAll] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  const apiRequest = useCallback(
    async (
      endpoint: string,
      options: RequestInit = {},
    ): Promise<NotificationResponse> => {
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

      const data = (await response.json().catch(() => ({}))) as NotificationResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    [],
  );

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      params.set("filter", filter);

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const data = await apiRequest(`/notifications?${params.toString()}`);

      setNotifications(data.notifications || []);
      window.dispatchEvent(new Event("employee-notifications-changed"));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications.",
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest, filter, search]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications],
  );

  const readCount = useMemo(
    () => notifications.filter((item) => item.is_read).length,
    [notifications],
  );

  const handleMarkRead = async (notificationId: string) => {
    setBusyId(notificationId);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(
        `/notifications/${notificationId}/read`,
        { method: "PATCH" },
      );

      setSuccess(data.message || "Notification marked as read.");
      await loadNotifications();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update notification.",
      );
    } finally {
      setBusyId("");
    }
  };

  const handleOpenLink = async (item: NotificationRecord) => {
    if (!item.link) return;
    if (!item.is_read) {
      try {
        await apiRequest(`/notifications/${item.id}/read`, { method: "PATCH" });
        window.dispatchEvent(new Event("employee-notifications-changed"));
      } catch {
        /* open the link anyway */
      }
    }
    navigate(item.link);
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;

    setBusyAll(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest("/notifications/read-all", {
        method: "PATCH",
      });

      setSuccess(data.message || "All notifications marked as read.");
      await loadNotifications();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark notifications as read.",
      );
    } finally {
      setBusyAll(false);
    }
  };

  const handleDelete = async (notificationId: string) => {
    if (!window.confirm("Are you sure you want to delete this notification?")) {
      return;
    }

    setBusyId(notificationId);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(`/notifications/${notificationId}`, {
        method: "DELETE",
      });

      setSuccess(data.message || "Notification deleted.");
      await loadNotifications();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete notification.",
      );
    } finally {
      setBusyId("");
    }
  };

  return (
    <EmployeeShell title="Notifications">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              My Notifications
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Stay updated with your tasks, leaves, attendance, and announcements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadNotifications}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={busyAll || unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <CheckCheck className="size-4" />
              Mark all read
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-600">
            <Check className="mt-0.5 size-4 shrink-0" />
            {success}
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="ml-auto"
              aria-label="Dismiss message"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Bell className="size-4" />
              Total Notifications
            </div>
            <p className="mt-3 text-3xl font-bold text-foreground">
              {notifications.length}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="size-4" />
              Unread
            </div>
            <p className="mt-3 text-3xl font-bold text-amber-600">
              {unreadCount}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircleIcon />
              Read
            </div>
            <p className="mt-3 text-3xl font-bold text-emerald-600">
              {readCount}
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", "All"],
                    ["unread", "Unread"],
                    ["read", "Read"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                      filter === value
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search notifications..."
                  className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          </div>

          <div className="divide-y divide-border">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground">
                <RefreshCw className="size-4 animate-spin" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                <div className="mb-4 rounded-full bg-muted p-4">
                  <Bell className="size-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-foreground">
                  No notifications found
                </h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  {filter === "unread"
                    ? "You're all caught up. There are no unread notifications."
                    : search.trim()
                      ? "Try a different search term."
                      : "New updates will appear here when they are available."}
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const Icon = notificationIcon(item.type);

                return (
                  <article
                    key={item.id}
                    className={`flex flex-col gap-4 p-4 transition-colors sm:flex-row sm:items-start sm:p-5 ${
                      item.is_read ? "bg-card" : "bg-primary/[0.035]"
                    }`}
                  >
                    <div
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${notificationColor(item.type)}`}
                    >
                      <Icon className="size-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-foreground">
                          {item.title}
                        </h3>

                        {!item.is_read && (
                          <span className="size-2 rounded-full bg-primary" />
                        )}

                        <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium capitalize text-muted-foreground">
                          {item.type}
                        </span>
                      </div>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                        {item.message}
                      </p>

                      <p className="mt-3 text-xs text-muted-foreground">
                        {formatDate(item.created_at)}
                        {item.is_read && item.read_at
                          ? ` · Read ${formatDate(item.read_at)}`
                          : ""}
                      </p>

                      {item.link && (
                        <a
                          href={item.link} onClick={(event) => { event.preventDefault(); handleOpenLink(item); }}
                          className="mt-3 inline-flex text-sm font-medium text-primary hover:underline"
                        >
                          View details
                        </a>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.id)}
                          disabled={busyId === item.id}
                          title="Mark as read"
                          aria-label="Mark notification as read"
                          className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                        >
                          <Check className="size-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        disabled={busyId === item.id}
                        title="Delete notification"
                        aria-label="Delete notification"
                        className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {!loading && notifications.length > 0 && (
            <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              Showing {notifications.length} notification
              {notifications.length === 1 ? "" : "s"} (maximum 100).
            </div>
          )}
        </section>
      </div>
    </EmployeeShell>
  );
}

function CheckCircleIcon() {
  return <Check className="size-4" />;
}
