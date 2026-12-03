require("dotenv").config({ path: __dirname + "/../.env" });
const pool = require("../config/db");

async function migrate() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.daily_progress (
        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
        progress_date date DEFAULT CURRENT_DATE NOT NULL,
        work_summary text NOT NULL,
        completed_work text,
        pending_work text,
        blockers text,
        hours_worked numeric(5,2),
        created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
        updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
        CONSTRAINT daily_progress_hours_worked_check CHECK (
          hours_worked IS NULL OR (hours_worked >= 0 AND hours_worked <= 24)
        )
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_daily_progress_employee_date
        ON public.daily_progress (employee_id, progress_date DESC);
    `);

    const oldExists = await pool.query(
      "SELECT to_regclass('public.employee_daily_progress') AS tbl"
    );
    if (oldExists.rows[0]?.tbl) {
      const copied = await pool.query(`
        INSERT INTO public.daily_progress (
          id, employee_id, progress_date, work_summary,
          completed_work, pending_work, blockers, hours_worked,
          created_at, updated_at
        )
        SELECT
          id, employee_id, progress_date, work_summary,
          completed_work, pending_work, blockers, hours_worked,
          created_at, updated_at
        FROM public.employee_daily_progress
        ON CONFLICT (id) DO NOTHING
        RETURNING id;
      `);
      console.log("Migrated rows into public.daily_progress:", copied.rows.length);
    }

    const cols = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'daily_progress'
      ORDER BY ordinal_position;
    `);
    console.table(cols.rows);
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
