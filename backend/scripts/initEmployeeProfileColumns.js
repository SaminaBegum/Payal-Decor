require("dotenv").config({ path: __dirname + "/../.env" });
const pool = require("../config/db");

async function migrate() {
  try {
    await pool.query(`
      ALTER TABLE public.employees
        ADD COLUMN IF NOT EXISTS address text,
        ADD COLUMN IF NOT EXISTS joining_date date,
        ADD COLUMN IF NOT EXISTS profile_photo text;
    `);

    await pool.query(`
      UPDATE public.employees
      SET joining_date = created_at::date
      WHERE joining_date IS NULL;
    `);

    const cols = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'employees'
      ORDER BY ordinal_position;
    `);
    console.table(cols.rows);
  } catch (err) {
    console.error("Migration error:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
