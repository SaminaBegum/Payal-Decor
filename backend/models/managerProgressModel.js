const pool = require("../config/db");

const COMBINED_PROGRESS_CTE = `
  WITH combined_progress AS (
    SELECT
      id,
      employee_id,
      progress_date,
      work_summary,
      completed_work,
      pending_work,
      blockers,
      hours_worked,
      created_at,
      updated_at
    FROM public.daily_progress
    UNION ALL
    SELECT
      ep.id,
      ep.employee_id,
      ep.progress_date,
      ep.work_summary,
      ep.completed_work,
      ep.pending_work,
      ep.blockers,
      ep.hours_worked,
      ep.created_at,
      ep.updated_at
    FROM public.employee_daily_progress ep
    WHERE NOT EXISTS (
      SELECT 1 FROM public.daily_progress dp WHERE dp.id = ep.id
    )
  )
`;

function buildFilterConditions(department, filters = {}) {
  const params = [department];
  const conditions = [
    "LOWER(TRIM(u.role)) = 'employee'",
    "u.is_active = TRUE",
    "LOWER(TRIM(e.status)) = 'active'",
    "LOWER(TRIM(e.department)) = LOWER(TRIM($1))",
  ];

  if (filters.employeeId) {
    params.push(filters.employeeId);
    conditions.push(`p.employee_id::text = $${params.length}`);
  }

  if (filters.startDate) {
    params.push(filters.startDate);
    conditions.push(`p.progress_date >= $${params.length}::date`);
  }

  if (filters.endDate) {
    params.push(filters.endDate);
    conditions.push(`p.progress_date <= $${params.length}::date`);
  }

  if (filters.hasBlockers) {
    conditions.push("NULLIF(TRIM(COALESCE(p.blockers, '')), '') IS NOT NULL");
  }

  if (filters.search) {
    params.push(`%${filters.search.toLowerCase()}%`);
    const idx = params.length;
    conditions.push(`(
      LOWER(COALESCE(e.full_name, '')) LIKE $${idx} OR
      LOWER(COALESCE(e.designation, '')) LIKE $${idx} OR
      LOWER(COALESCE(p.work_summary, '')) LIKE $${idx} OR
      LOWER(COALESCE(p.completed_work, '')) LIKE $${idx} OR
      LOWER(COALESCE(p.pending_work, '')) LIKE $${idx} OR
      LOWER(COALESCE(p.blockers, '')) LIKE $${idx}
    )`);
  }

  return {
    whereClause: conditions.join(" AND "),
    params,
  };
}

const getProgressByDepartment = async (department, options = 100) => {
  const filters =
    typeof options === "number" ? { limit: options } : options || {};
  const limit = Number.isInteger(filters.limit)
    ? Math.min(Math.max(filters.limit, 1), 500)
    : 100;

  const { whereClause, params } = buildFilterConditions(department, filters);
  params.push(limit);
  const limitParam = `$${params.length}`;

  const result = await pool.query(
    `
      ${COMBINED_PROGRESS_CTE}
      SELECT
        p.id,
        p.employee_id,
        e.full_name,
        e.full_name AS employee_name,
        e.email,
        e.designation,
        e.department,
        to_char(p.progress_date, 'YYYY-MM-DD') AS progress_date,
        p.work_summary,
        p.completed_work,
        p.pending_work,
        p.blockers,
        p.hours_worked::float8 AS hours_worked,
        p.created_at,
        p.updated_at
      FROM combined_progress p
      INNER JOIN public.employees e
        ON e.id = p.employee_id
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE ${whereClause}
      ORDER BY p.progress_date DESC, p.created_at DESC
      LIMIT ${limitParam}
    `,
    params
  );

  return result.rows;
};

const getProgressSummaryByDepartment = async (department) => {
  const [summaryRes, teamRes] = await Promise.all([
    pool.query(
      `
        ${COMBINED_PROGRESS_CTE}
        SELECT
          COUNT(*)::int AS total_reports,
          COUNT(*) FILTER (WHERE p.progress_date = CURRENT_DATE)::int AS today_reports,
          COUNT(DISTINCT p.employee_id) FILTER (WHERE p.progress_date = CURRENT_DATE)::int AS active_today_members,
          COUNT(*) FILTER (WHERE NULLIF(TRIM(COALESCE(p.blockers, '')), '') IS NOT NULL)::int AS blocker_reports,
          COALESCE(SUM(p.hours_worked), 0)::float8 AS total_hours
        FROM combined_progress p
        INNER JOIN public.employees e
          ON e.id = p.employee_id
        INNER JOIN public.users u
          ON u.id = e.user_id
        WHERE LOWER(TRIM(u.role)) = 'employee'
          AND u.is_active = TRUE
          AND LOWER(TRIM(e.status)) = 'active'
          AND LOWER(TRIM(e.department)) = LOWER(TRIM($1))
      `,
      [department]
    ),
    pool.query(
      `
        ${COMBINED_PROGRESS_CTE}
        SELECT
          e.id,
          e.full_name,
          e.email,
          e.designation,
          e.department,
          COUNT(p.id)::int AS report_count,
          COALESCE(SUM(p.hours_worked), 0)::float8 AS total_hours,
          BOOL_OR(p.progress_date = CURRENT_DATE) AS submitted_today,
          to_char(MAX(p.progress_date), 'YYYY-MM-DD') AS last_report_date
        FROM public.employees e
        INNER JOIN public.users u
          ON u.id = e.user_id
        LEFT JOIN combined_progress p
          ON p.employee_id = e.id
        WHERE LOWER(TRIM(u.role)) = 'employee'
          AND u.is_active = TRUE
          AND LOWER(TRIM(e.status)) = 'active'
          AND LOWER(TRIM(e.department)) = LOWER(TRIM($1))
        GROUP BY e.id, e.full_name, e.email, e.designation, e.department
        ORDER BY submitted_today DESC NULLS LAST, e.full_name ASC
      `,
      [department]
    ),
  ]);

  const row = summaryRes.rows[0] || {};
  return {
    summary: {
      totalReports: Number(row.total_reports || 0),
      todayReports: Number(row.today_reports || 0),
      activeTodayMembers: Number(row.active_today_members || 0),
      blockerReports: Number(row.blocker_reports || 0),
      totalHours: Math.round(Number(row.total_hours || 0) * 100) / 100,
      teamSize: teamRes.rows.length,
    },
    teamSummary: teamRes.rows.map((member) => ({
      id: member.id,
      full_name: member.full_name,
      email: member.email,
      designation: member.designation,
      department: member.department,
      reportCount: Number(member.report_count || 0),
      totalHours: Math.round(Number(member.total_hours || 0) * 100) / 100,
      submittedToday: Boolean(member.submitted_today),
      lastReportDate: member.last_report_date || null,
    })),
  };
};

const getProgressEntryById = async (id, department) => {
  const result = await pool.query(
    `
      ${COMBINED_PROGRESS_CTE}
      SELECT
        p.id,
        p.employee_id,
        e.full_name,
        e.full_name AS employee_name,
        e.email,
        e.designation,
        e.department,
        to_char(p.progress_date, 'YYYY-MM-DD') AS progress_date,
        p.work_summary,
        p.completed_work,
        p.pending_work,
        p.blockers,
        p.hours_worked::float8 AS hours_worked,
        p.created_at,
        p.updated_at
      FROM combined_progress p
      INNER JOIN public.employees e
        ON e.id = p.employee_id
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE p.id::text = $1
        AND LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
        AND LOWER(TRIM(e.status)) = 'active'
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($2))
      LIMIT 1
    `,
    [id, department]
  );

  return result.rows[0] || null;
};

module.exports = {
  getProgressByDepartment,
  getProgressSummaryByDepartment,
  getProgressEntryById,
};
