require("dotenv").config({ path: __dirname + "/../.env" });
const pool = require("../config/db");
const { ensureEmployeeProjectsTable } = require("../models/employeeProjectModel");

async function run() {
  console.log("--- Initializing public.employee_projects Table in PostgreSQL ---");
  try {
    await ensureEmployeeProjectsTable();
    const res = await pool.query(
      `SELECT id, code, name, status, stage, progress FROM public.employee_projects ORDER BY code ASC`
    );
    console.log(`Table public.employee_projects ready with ${res.rowCount} rows:`);
    console.table(res.rows);
  } catch (error) {
    console.error("Failed to initialize employee_projects table:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
