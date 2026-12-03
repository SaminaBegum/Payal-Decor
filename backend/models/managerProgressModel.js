const pool = require("../config/db");

const getProgressByDepartment = async (department, limit = 100) => {
  const result = await pool.query(
    `
      SELECT
        p.id,
        p.employee_id,
        e.full_name,
        e.designation,
        e.department,
        p.progress_date,
        p.work_summary,
        p.completed_work,
        p.pending_work,
        p.blockers,
        p.hours_worked,
        p.created_at,
        p.updated_at
      FROM public.employee_daily_progress p
      INNER JOIN public.employees e
        ON e.id = p.employee_id
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
        AND LOWER(TRIM(e.status)) = 'active'
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($1))
      ORDER BY p.progress_date DESC, p.created_at DESC
      LIMIT $2
    `,
    [department, limit]
  );

  return result.rows;
};

module.exports = {
  getProgressByDepartment,
};
