const express = require("express");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const router = express.Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

const ready = pool.query(`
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

const auth = (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ success: false, message: "Not authenticated" });
    const d = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = d.id || d.userId || d.user_id || d.sub;
    if (!req.userId) return res.status(401).json({ success: false, message: "Invalid token" });
    next();
  } catch (e) {
    return res.status(401).json({ success: false, message: "Session expired" });
  }
};

router.use(auth);

router.get("/tickets", async (req, res) => {
  try {
    await ready;
    const r = await pool.query(
      "SELECT id, category, priority, subject, description, status, created_at FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC",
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
    res.status(201).json({ success: true, message: "Ticket submitted", data: r.rows[0] });
  } catch (e) {
    console.error("support create error:", e.message);
    res.status(500).json({ success: false, message: "Could not submit ticket" });
  }
});

module.exports = router;
