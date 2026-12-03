// src/hooks/useHeaderSummary.ts
import { useCallback, useEffect, useState } from "react";
import { getAuthToken } from "@/lib/auth";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";


async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${API}/header${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export function timeAgo(iso: string) {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

export function getUrgency(iso: string): "today" | "tomorrow" | "upcoming" {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date(iso)) - day(new Date())) / 86400000);
  return diff <= 0 ? "today" : diff === 1 ? "tomorrow" : "upcoming";
}

type Summary = { notifications: any[]; meetings: any[]; threads: any[] };

export function useHeaderSummary(pollMs = 60000) {
  const [data, setData] = useState<Summary>({ notifications: [], meetings: [], threads: [] });
  const [messages, setMessages] = useState<any[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api<Summary>("/summary"));
    } catch (e) {
      console.error("Header refresh failed:", e);
    }
  }, []);

   useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (id === null) id = setInterval(refresh, pollMs);
    };
    const stop = () => {
      if (id !== null) {
        clearInterval(id);
        id = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else {
        refresh();
        start();
      }
    };

    refresh();
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refresh, pollMs]);

  /* Notifications */
  const markNotificationRead = async (id: number) => {
    setData((d) => ({ ...d, notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
    await api(`/notifications/${id}/read`, { method: "PATCH" }).catch(refresh);
  };

  const markAllNotificationsRead = async () => {
    setData((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) }));
    await api("/notifications/read-all", { method: "POST" }).catch(refresh);
  };

  const deleteNotification = async (id: number) => {
    setData((d) => ({ ...d, notifications: d.notifications.filter((n) => n.id !== id) }));
    await api(`/notifications/${id}`, { method: "DELETE" }).catch(refresh);
  };

  const clearNotifications = async (scope: "all" | "read" = "all") => {
    setData((d) => ({
      ...d,
      notifications: scope === "read" ? d.notifications.filter((n) => !n.read) : [],
    }));
    await api(`/notifications${scope === "read" ? "?scope=read" : ""}`, { method: "DELETE" }).catch(refresh);
  };

  /* Meetings */
  const addMeeting = async (body: Record<string, unknown>) => {
    await api("/meetings", { method: "POST", body: JSON.stringify(body) });
    await refresh();
  };

  const updateMeetingStatus = async (id: number, status: string) => {
    await api(`/meetings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    await refresh();
  };

  /* Chat */
  const openThread = async (id: number) => {
    setActiveThreadId(id);
    setData((d) => ({ ...d, threads: d.threads.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)) }));
    setMessages(await api<any[]>(`/threads/${id}/messages`));
    api(`/threads/${id}/read`, { method: "POST" }).catch(() => {});
  };

  // sender "client" = staff logging what the client said on WhatsApp / phone
  const sendMessage = async (text: string, sender: "user" | "client" = "user") => {
    if (activeThreadId === null) return;
    const saved = await api<any>(`/threads/${activeThreadId}/messages`, {
      method: "POST",
      body: JSON.stringify({ text, sender }),
    });
    setMessages((m) => [...m, saved]);
    refresh();
  };

  return {
    notifications: data.notifications,
    meetings: data.meetings,
    threads: data.threads,
    messages,
    activeThreadId,
    refresh,
    unreadNotifCount: data.notifications.filter((n) => !n.read).length,
    totalUnreadMessages: data.threads.reduce((s, t) => s + (t.unreadCount ?? 0), 0),
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications,
    addMeeting,
    updateMeetingStatus,
    openThread,
    closeThread: () => setActiveThreadId(null),
    sendMessage,
  };
}

/**
 * Call from the CRM: finds or creates the chat thread for a lead,
 * then asks the header to open it (HeaderActions listens for this event).
 */
export async function openChatForLead(lead: {
  id: string;
  businessName: string;
  category?: string;
  primaryPhone?: string;
}) {
  const { id } = await api<{ id: number }>("/threads/ensure", {
    method: "POST",
    body: JSON.stringify({
      leadId: lead.id,
      clientName: lead.businessName,
      clientCompany: lead.category || "",
      phone: lead.primaryPhone || "",
    }),
  });
  window.dispatchEvent(new CustomEvent("open-client-chat", { detail: { threadId: id } }));
}