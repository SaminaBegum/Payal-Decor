require("dotenv").config({ path: __dirname + "/../.env" });
const pool = require("../config/db");

async function dropGenderTypeColumn() {
  console.log("--- Dropping genderType column from public.crm table ---");
  try {
    await pool.query(`ALTER TABLE public.crm DROP COLUMN IF EXISTS "genderType";`);
    const cols = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'crm'
      ORDER BY ordinal_position;
    `);
    console.log("Updated public.crm columns:");
    console.table(cols.rows);
  } catch (error) {
    console.error("Failed to drop genderType column:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

dropGenderTypeColumn();
