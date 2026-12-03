require("dotenv").config();
const pool = require("../config/db");
const fs = require("fs");
const path = require("path");
(async () => {
  const sql = fs.readFileSync(path.join(__dirname, "..", "schema.sql"), "utf8");
  const start = sql.lastIndexOf("-- Name: system_settings;");
  await pool.query(sql.slice(start - 3));
  console.log("system_settings and audit_logs ready");
  process.exit(0);
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
