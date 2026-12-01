// models/headerModel.js
const pool = require("../config/db");

/* ------------------------- NOTIFICATIONS ------------------------- */

const mapNotification = (r) => ({
  id: r.id,
  title: r.title,
  message: r.message,
  category: r.category,
  actionText: r.action_text,
  actionUrl: r.action_url,
  read: r.read,
  createdAt: r.created_at,
});

const getNotifications = async () => {
  const result = await pool.query(
    "SELECT * FROM public.notifications ORDER BY created_at DESC LIMIT 50"
  );
  return result.rows.map(mapNotification);
};

// Call this from ANY other controller when a real event happens
// e.g. await headerModel.createNotification({ title, message, category: "sales", actionText: "Generate Sales Order" })
const createNotification = async ({ title, message, category, actionText, actionUrl }) => {
  const result = await pool.query(
    `INSERT INTO public.notifications (title, message, category, action_text, action_url)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [title, message, category, actionText || null, actionUrl || null]
  );
  return mapNotification(result.rows[0]);
};

const markNotificationRead = async (id) => {
  const result = await pool.query(
    "UPDATE public.notifications SET read = TRUE WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
};

const markAllNotificationsRead = async () => {
  await pool.query("UPDATE public.notifications SET read = TRUE WHERE read = FALSE");
};

/* --------------------------- MEETINGS ---------------------------- */

const mapMeeting = (r) => ({
  id: r.id,
  title: r.title,
  clientName: r.client_name,
  clientCompany: r.client_company || "",
  clientRole: r.client_role || "",
  phone: r.phone || "",
  scheduledAt: r.scheduled_at,
  endAt: r.end_at,
  type: r.type,
  location: r.location || "",
  isVirtual: r.is_virtual,
  meetingLink: r.meeting_link || "",
  agenda: r.agenda || "",
  status: r.status,
});

const getMeetings = async () => {
  const result = await pool.query(
    `SELECT * FROM public.client_meetings
     WHERE status <> 'Completed'
       AND scheduled_at >= date_trunc('day', now())
     ORDER BY scheduled_at ASC`
  );
  return result.rows.map(mapMeeting);
};

const createMeeting = async (d) => {
  const result = await pool.query(
    `INSERT INTO public.client_meetings
      (title, client_name, client_company, client_role, phone, scheduled_at, end_at,
       type, location, is_virtual, meeting_link, agenda)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      d.title,
      d.clientName,
      d.clientCompany || null,
      d.clientRole || "Client Representative",
      d.phone || null,
      d.scheduledAt,
      d.endAt || null,
      d.type || "Site Visit",
      d.location || null,
      !!d.isVirtual,
      d.meetingLink || null,
      d.agenda || null,
    ]
  );
  return mapMeeting(result.rows[0]);
};

const updateMeetingStatus = async (id, status) => {
  const result = await pool.query(
    "UPDATE public.client_meetings SET status = $1 WHERE id = $2 RETURNING *",
    [status, id]
  );
  return result.rows[0] ? mapMeeting(result.rows[0]) : null;
};

/* ---------------------------- CHAT ------------------------------- */

const getThreads = async () => {
  const result = await pool.query(
    `SELECT t.id, t.client_name, t.client_company, t.avatar_color,
            COUNT(m.id) FILTER (WHERE m.sender = 'client' AND m.read = FALSE)::int AS unread_count,
            lm.text AS last_message, lm.created_at AS last_at
     FROM public.chat_threads t
     LEFT JOIN public.chat_messages m ON m.thread_id = t.id
     LEFT JOIN LATERAL (
       SELECT text, created_at FROM public.chat_messages
       WHERE thread_id = t.id ORDER BY created_at DESC LIMIT 1
     ) lm ON TRUE
     GROUP BY t.id, lm.text, lm.created_at
     ORDER BY lm.created_at DESC NULLS LAST`
  );
  return result.rows.map((r) => ({
    id: r.id,
    clientName: r.client_name,
    clientCompany: r.client_company || "",
    avatarColor: r.avatar_color,
    unreadCount: r.unread_count,
    lastMessage: r.last_message || "",
    lastAt: r.last_at,
  }));
};

const getMessages = async (threadId) => {
  const result = await pool.query(
    "SELECT id, sender, text, created_at FROM public.chat_messages WHERE thread_id = $1 ORDER BY created_at ASC",
    [threadId]
  );
  return result.rows.map((r) => ({
    id: r.id,
    sender: r.sender,
    text: r.text,
    createdAt: r.created_at,
  }));
};

const createMessage = async (threadId, text) => {
  const result = await pool.query(
    `INSERT INTO public.chat_messages (thread_id, sender, text, read)
     VALUES ($1, 'user', $2, TRUE) RETURNING id, sender, text, created_at`,
    [threadId, text]
  );
  const r = result.rows[0];
  return { id: r.id, sender: r.sender, text: r.text, createdAt: r.created_at };
};

const markThreadRead = async (threadId) => {
  await pool.query(
    "UPDATE public.chat_messages SET read = TRUE WHERE thread_id = $1 AND sender = 'client'",
    [threadId]
  );
};

module.exports = {
  getNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  getMeetings,
  createMeeting,
  updateMeetingStatus,
  getThreads,
  getMessages,
  createMessage,
  markThreadRead,
};