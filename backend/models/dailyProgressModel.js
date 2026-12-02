const pool = require("../config/db");

const findActiveEmployeeByUserId = async (userId, client = pool) => {
  const result = await client.query(
    `SELECT
       id,
       user_id,
       full_name,
       email,
       phone,
       designation,
       department,
       status
     FROM public.employees
     WHERE user_id = $1
       AND LOWER(TRIM(COALESCE(status, ''))) = 'active'
     LIMIT 1`,
    [userId]
  );

  return result.rows[0] || null;
};

const createDailyProgress = async (employeeId, data) => {
  const result = await pool.query(
    `INSERT INTO public.daily_progress
      (employee_id, progress_date, work_summary, completed_work,
       pending_work, blockers, hours_worked)
     VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6)
     RETURNING
       id,
       employee_id,
       progress_date,
       work_summary,
       completed_work,
       pending_work,
       blockers,
       hours_worked,
       created_at,
       updated_at`,
    [
      employeeId,
      data.work_summary,
      data.completed_work || null,
      data.pending_work || null,
      data.blockers || null,
      data.hours_worked ?? null,
    ]
  );

  return result.rows[0];
};

const getDailyProgressByEmployee = async (employeeId, limit = 50) => {
  const result = await pool.query(
    `SELECT
       dp.id,
       dp.employee_id,
       e.full_name AS employee_name,
       dp.progress_date,
       dp.work_summary,
       dp.completed_work,
       dp.pending_work,
       dp.blockers,
       dp.hours_worked,
       dp.created_at,
       dp.updated_at
     FROM public.daily_progress dp
     LEFT JOIN public.employees e ON e.id = dp.employee_id
     WHERE dp.employee_id = $1
     ORDER BY dp.progress_date DESC, dp.created_at DESC
     LIMIT $2`,
    [employeeId, limit]
  );

  return result.rows;
};

const getAllDailyProgress = async (limit = 100) => {
  const result = await pool.query(
    `SELECT
       dp.id,
       dp.employee_id,
       e.full_name AS employee_name,
       dp.progress_date,
       dp.work_summary,
       dp.completed_work,
       dp.pending_work,
       dp.blockers,
       dp.hours_worked,
       dp.created_at,
       dp.updated_at
     FROM public.daily_progress dp
     LEFT JOIN public.employees e ON e.id = dp.employee_id
     ORDER BY dp.progress_date DESC, dp.created_at DESC
     LIMIT $1`,
    [limit]
  );

  return result.rows;
};

const deleteDailyProgress = async (id, employeeId = null) => {
  if (employeeId) {
    const result = await pool.query(
      `DELETE FROM public.daily_progress
       WHERE id = $1 AND employee_id = $2
       RETURNING id`,
      [id, employeeId]
    );
    return result.rows[0] || null;
  }

  const result = await pool.query(
    `DELETE FROM public.daily_progress
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  return result.rows[0] || null;
};

module.exports = {
  findActiveEmployeeByUserId,
  createDailyProgress,
  getDailyProgressByEmployee,
  getAllDailyProgress,
  deleteDailyProgress,
};
