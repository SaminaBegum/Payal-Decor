const express = require("express");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { findEmployeeByUserId } = require("../models/leaveModel");
const { createNotification } = require("../models/notificationModel");

const router = express.Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

const STATUSES = ["Open", "In Progress", "Resolved", "Closed"];


const ready = (async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      category VARCHAR(50) NOT NULL DEFAULT 'General',
      priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
      subject VARCHAR(200) NOT NULL,
      description TEXT NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'Open',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    "ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW()"
  );
  await pool.query(`
    CREATE TABLE IF NOT EXISTS support_ticket_replies (
      id SERIAL PRIMARY KEY,
      ticket_id INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
})();

ready.catch((err) => {
  console.error('Support tables initialization failed:', err.message);
});

// Project-standard auth runs first; this exposes req.userId for the queries below
const setUserId = (req, res, next) => {
  req.userId = String(req.user.id);
  next();
};
// Sends a bell notification to Admin when an employee raises a ticket or replies.
// Never breaks the request: failures are only logged.
async function notifyAdmins(title, message) {
  try {
    const headerModel = require("../models/headerModel");
    await headerModel.createNotification({
      title,
      message,
      category: "alert",
      actionText: "View Ticket",
      actionUrl: "/admin/support",
    });
  } catch (e) {
    console.warn("admin notify skipped:", e.message);
  }
}

// Sends an in-app notification to the employee who owns the ticket.
// Never breaks the request: failures are only logged.
async function notifyUser(userId, title, message, ticketId) {
  try {
    const employee = await findEmployeeByUserId(userId);
    if (!employee) return;
    await createNotification({
      employeeId: employee.id,
      title,
      message,
      type: "system",
      link: ticketId ? `/employee-help?ticket=${ticketId}` : "/employee-help",
    });
  } catch (e) {
    console.warn("notify skipped:", e.message);
  }
}
router.use(authMiddleware, setUserId);

/* ---------------- Employee routes ---------------- */

router.get("/tickets", async (req, res) => {
  try {
    await ready;
    const r = await pool.query(
      `SELECT t.id, t.category, t.priority, t.subject, t.description, t.status, t.created_at,
              (SELECT COUNT(*)::int FROM support_ticket_replies r WHERE r.ticket_id = t.id) AS reply_count
       FROM support_tickets t WHERE t.user_id = $1 ORDER BY t.created_at DESC`,
      [req.userId]
    );
    res.json({ success: true, data: r.rows });
  } catch (e) {
    console.error("support list error:", e.message);
    res.status(500).json({ success: false, message: "Could not load tickets" });
  }
});

router.post("/tickets", async (req, res) => {
  try {
    await ready;
    const { category = "General", priority = "Medium", subject, description } = req.body || {};
    if (!subject || !subject.trim() || !description || !description.trim()) {
      return res.status(400).json({ success: false, message: "Subject and description are required" });
    }
    const r = await pool.query(
      "INSERT INTO support_tickets (user_id, category, priority, subject, description) VALUES ($1,$2,$3,$4,$5) RETURNING id, category, priority, subject, description, status, created_at",
      [req.userId, category, priority, subject.trim(), description.trim()]
    );
    await notifyAdmins("New support ticket", `Ticket #${r.rows[0].id} "${r.rows[0].subject}" was raised by an employee.`);
    res.status(201).json({ success: true, message: "Ticket submitted", data: r.rows[0] });
  } catch (e) {
    console.error("support create error:", e.message);
    res.status(500).json({ success: false, message: "Could not submit ticket" });
  }
});

router.get("/tickets/:id", async (req, res) => {
  try {
    await ready;
    const t = await pool.query(
      "SELECT id, category, priority, subject, description, status, created_at FROM support_tickets WHERE id = $1 AND user_id = $2",
      [req.params.id, req.userId]
    );
    if (!t.rows[0]) return res.status(404).json({ success: false, message: "Ticket not found" });
    const r = await pool.query(
      "SELECT id, is_admin, message, created_at FROM support_ticket_replies WHERE ticket_id = $1 ORDER BY created_at ASC",
      [req.params.id]
    );
    res.json({ success: true, data: { ...t.rows[0], replies: r.rows } });
  } catch (e) {
    console.error("support detail error:", e.message);
    res.status(500).json({ success: false, message: "Could not load ticket" });
  }
});

router.post("/tickets/:id/replies", async (req, res) => {
  try {
    await ready;
    const message = ((req.body || {}).message || "").trim();
    if (!message) return res.status(400).json({ success: false, message: "Message is required" });
    const t = await pool.query(
      "SELECT id, status FROM support_tickets WHERE id = $1 AND user_id = $2",
      [req.params.id, req.userId]
    );
    if (!t.rows[0]) return res.status(404).json({ success: false, message: "Ticket not found" });
    if (t.rows[0].status === "Closed") {
      return res.status(400).json({ success: false, message: "This ticket is closed" });
    }
    const r = await pool.query(
      "INSERT INTO support_ticket_replies (ticket_id, user_id, is_admin, message) VALUES ($1,$2,FALSE,$3) RETURNING id, is_admin, message, created_at",
      [req.params.id, req.userId, message]
    );
    await pool.query("UPDATE support_tickets SET updated_at = NOW() WHERE id = $1", [req.params.id]);
    await notifyAdmins("New reply on support ticket", `Employee replied on ticket #${req.params.id}: ${message.slice(0, 80)}`);
    res.status(201).json({ success: true, data: r.rows[0] });
  } catch (e) {
    console.error("support reply error:", e.message);
    res.status(500).json({ success: false, message: "Could not send reply" });
  }
});

/* ---------------- Admin routes ---------------- */

router.get("/admin/tickets", roleMiddleware("Admin"), async (req, res) => {
  try {
    await ready;
    const { status, priority } = req.query;
    const where = [];
    const params = [];
    if (status && STATUSES.includes(status)) {
      params.push(status);
      where.push(`t.status = $${params.length}`);
    }
    if (priority) {
      params.push(priority);
      where.push(`t.priority = $${params.length}`);
    }
    const r = await pool.query(
      `SELECT t.id, t.user_id, t.category, t.priority, t.subject, t.description, t.status, t.created_at, t.updated_at,
              (SELECT COUNT(*)::int FROM support_ticket_replies r WHERE r.ticket_id = t.id) AS reply_count
       FROM support_tickets t
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY t.created_at DESC`,
      params
    );
    let rows = r.rows;
    try {
      const ids = [...new Set(rows.map((x) => x.user_id))];
      if (ids.length) {
        const u = await pool.query(
          "SELECT id::text AS id, full_name AS name FROM users WHERE id::text = ANY($1)",
          [ids]
        );
        const names = Object.fromEntries(u.rows.map((x) => [x.id, x.name]));
        rows = rows.map((x) => ({ ...x, employee_name: names[x.user_id] || null }));
      }
    } catch (e) {
      /* name lookup is optional */
    }
    res.json({ success: true, data: rows });
  } catch (e) {
    console.error("support admin list error:", e.message);
    res.status(500).json({ success: false, message: "Could not load tickets" });
  }
});

router.get("/admin/tickets/:id", roleMiddleware("Admin"), async (req, res) => {
  try {
    await ready;
    const t = await pool.query("SELECT * FROM support_tickets WHERE id = $1", [req.params.id]);
    if (!t.rows[0]) return res.status(404).json({ success: false, message: "Ticket not found" });
    const r = await pool.query(
      "SELECT id, is_admin, message, created_at FROM support_ticket_replies WHERE ticket_id = $1 ORDER BY created_at ASC",
      [req.params.id]
    );
    res.json({ success: true, data: { ...t.rows[0], replies: r.rows } });
  } catch (e) {
    console.error("support admin detail error:", e.message);
    res.status(500).json({ success: false, message: "Could not load ticket" });
  }
});

router.patch("/admin/tickets/:id/status", roleMiddleware("Admin"), async (req, res) => {
  try {
    await ready;
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const prev = await pool.query("SELECT status FROM support_tickets WHERE id = $1", [req.params.id]);
    if (!prev.rows[0]) return res.status(404).json({ success: false, message: "Ticket not found" });
    const changed = prev.rows[0].status !== status;

    const r = await pool.query(
      "UPDATE support_tickets SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, user_id, subject, status",
      [status, req.params.id]
    );
    const t = r.rows[0];
    if (changed) {
      await notifyUser(t.user_id, "Support ticket updated", `Ticket #${t.id} "${t.subject}" is now ${t.status}.`, t.id);
    }
    res.json({ success: true, data: t });
  } catch (e) {
    console.error("support status error:", e.message);
    res.status(500).json({ success: false, message: "Could not update status" });
  }
});

router.post("/admin/tickets/:id/replies", roleMiddleware("Admin"), async (req, res) => {
  try {
    await ready;
    const message = ((req.body || {}).message || "").trim();
    if (!message) return res.status(400).json({ success: false, message: "Message is required" });
    const t = await pool.query("SELECT id, user_id, subject, status FROM support_tickets WHERE id = $1", [req.params.id]);
    if (!t.rows[0]) return res.status(404).json({ success: false, message: "Ticket not found" });
    const ticket = t.rows[0];
    const r = await pool.query(
      "INSERT INTO support_ticket_replies (ticket_id, user_id, is_admin, message) VALUES ($1,$2,TRUE,$3) RETURNING id, is_admin, message, created_at",
      [ticket.id, req.userId, message]
    );
    await pool.query(
      "UPDATE support_tickets SET updated_at = NOW(), status = CASE WHEN status = 'Open' THEN 'In Progress' ELSE status END WHERE id = $1",
      [ticket.id]
    );
    await notifyUser(ticket.user_id, "New reply on your ticket", `Support replied to ticket #${ticket.id} "${ticket.subject}".`, ticket.id);
    res.status(201).json({ success: true, data: r.rows[0] });
  } catch (e) {
    console.error("support admin reply error:", e.message);
    res.status(500).json({ success: false, message: "Could not send reply" });
  }
});

module.exports = router;