const pool = require("../config/db");

const ACTIVE_TEAM_FILTER = `
  LOWER(TRIM(u.role)) = 'employee'
  AND u.is_active = TRUE
  AND LOWER(TRIM(e.status)) = 'active'
  AND LOWER(TRIM(e.department)) = LOWER(TRIM($1))
`;

const getTeamByDepartment = async (department, filters = {}) => {
  const params = [department];
  const conditions = [ACTIVE_TEAM_FILTER];

  if (filters.designation && filters.designation !== "All") {
    params.push(filters.designation);
    conditions.push(
      `LOWER(TRIM(COALESCE(e.designation, ''))) = LOWER(TRIM($${params.length}))`
    );
  }

  if (filters.search) {
    params.push(`%${filters.search.toLowerCase()}%`);
    const idx = params.length;
    conditions.push(`(
      LOWER(COALESCE(e.full_name, '')) LIKE $${idx} OR
      LOWER(COALESCE(e.email, '')) LIKE $${idx} OR
      LOWER(COALESCE(e.designation, '')) LIKE $${idx} OR
      LOWER(COALESCE(e.phone, '')) LIKE $${idx}
    )`);
  }

  const result = await pool.query(
    `
      WITH combined_progress AS (
        SELECT id, employee_id, progress_date
        FROM public.daily_progress
        UNION ALL
        SELECT ep.id, ep.employee_id, ep.progress_date
        FROM public.employee_daily_progress ep
        WHERE NOT EXISTS (
          SELECT 1 FROM public.daily_progress dp WHERE dp.id = ep.id
        )
      )
      SELECT
        e.id,
        e.user_id,
        e.full_name,
        e.email,
        e.phone,
        e.address,
        e.designation,
        e.department,
        COALESCE(
          to_char(e.joining_date, 'YYYY-MM-DD'),
          to_char(e.created_at, 'YYYY-MM-DD')
        ) AS joining_date,
        e.profile_photo,
        e.status,
        COALESCE(task_stats.total_tasks, 0)::int AS total_tasks,
        COALESCE(task_stats.active_tasks, 0)::int AS active_tasks,
        COALESCE(task_stats.completed_tasks, 0)::int AS completed_tasks,
        COALESCE(task_stats.blocked_tasks, 0)::int AS blocked_tasks,
        COALESCE(prog_stats.progress_count, 0)::int AS progress_count,
        to_char(prog_stats.last_progress_date, 'YYYY-MM-DD') AS last_progress_date,
        att.check_in_at AS today_check_in,
        att.check_out_at AS today_check_out,
        CASE
          WHEN att.check_in_at IS NOT NULL AND att.check_out_at IS NOT NULL THEN 'Checked Out'
          WHEN att.check_in_at IS NOT NULL THEN 'Present'
          ELSE 'Not Checked In'
        END AS today_attendance_status,
        COALESCE(leave_stats.pending_leaves, 0)::int AS pending_leaves
      FROM public.employees e
      INNER JOIN public.users u
        ON u.id = e.user_id
      LEFT JOIN LATERAL (
        SELECT
          COUNT(*)::int AS total_tasks,
          COUNT(*) FILTER (
            WHERE LOWER(TRIM(COALESCE(t.status, ''))) NOT IN ('completed', 'done')
          )::int AS active_tasks,
          COUNT(*) FILTER (
            WHERE LOWER(TRIM(COALESCE(t.status, ''))) = 'completed'
          )::int AS completed_tasks,
          COUNT(*) FILTER (
            WHERE LOWER(TRIM(COALESCE(t.status, ''))) IN ('blocked', 'on hold')
          )::int AS blocked_tasks
        FROM public.operation_tasks t
        WHERE LOWER(TRIM(COALESCE(t.employee, ''))) = LOWER(TRIM(e.full_name))
      ) task_stats ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          COUNT(*)::int AS progress_count,
          MAX(p.progress_date) AS last_progress_date
        FROM combined_progress p
        WHERE p.employee_id = e.id
      ) prog_stats ON TRUE
      LEFT JOIN LATERAL (
        SELECT a.check_in_at, a.check_out_at
        FROM public.employee_attendance a
        WHERE a.employee_id = e.id
          AND a.attendance_date = CURRENT_DATE
        LIMIT 1
      ) att ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS pending_leaves
        FROM public.employee_leaves l
        WHERE l.employee_id = e.id
          AND l.status = 'Pending'
      ) leave_stats ON TRUE
      WHERE ${conditions.join(" AND ")}
      ORDER BY e.full_name ASC
    `,
    params
  );

  return result.rows;
};

const getDesignationsByDepartment = async (department) => {
  const result = await pool.query(
    `
      SELECT DISTINCT TRIM(e.designation) AS designation
      FROM public.employees e
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE ${ACTIVE_TEAM_FILTER}
        AND NULLIF(TRIM(COALESCE(e.designation, '')), '') IS NOT NULL
      ORDER BY designation ASC
    `,
    [department]
  );

  return result.rows.map((row) => row.designation);
};

const getTeamMemberById = async (employeeId, department) => {
  const memberRes = await pool.query(
    `
      SELECT
        e.id,
        e.user_id,
        e.full_name,
        e.email,
        e.phone,
        e.address,
        e.designation,
        e.department,
        COALESCE(
          to_char(e.joining_date, 'YYYY-MM-DD'),
          to_char(e.created_at, 'YYYY-MM-DD')
        ) AS joining_date,
        e.profile_photo,
        e.status
      FROM public.employees e
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE e.id::text = $1
        AND LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
        AND LOWER(TRIM(e.status)) = 'active'
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($2))
      LIMIT 1
    `,
    [employeeId, department]
  );

  const member = memberRes.rows[0];
  if (!member) return null;

  const [tasksRes, attendanceRes, progressRes, leavesRes] = await Promise.all([
    pool.query(
      `
        SELECT
          id,
          "taskId",
          workstream,
          "taskActivity",
          priority,
          status,
          to_char("targetDate", 'YYYY-MM-DD') AS "targetDate"
        FROM public.operation_tasks
        WHERE LOWER(TRIM(COALESCE(employee, ''))) = LOWER(TRIM($1))
        ORDER BY "updatedAt" DESC NULLS LAST, "createdAt" DESC NULLS LAST
        LIMIT 10
      `,
      [member.full_name]
    ),
    pool.query(
      `
        SELECT
          id,
          to_char(attendance_date, 'YYYY-MM-DD') AS attendance_date,
          check_in_at,
          check_out_at,
          status
        FROM public.employee_attendance
        WHERE employee_id = $1
        ORDER BY attendance_date DESC
        LIMIT 7
      `,
      [member.id]
    ),
    pool.query(
      `
        WITH combined_progress AS (
          SELECT id, employee_id, progress_date, work_summary, hours_worked, blockers, created_at
          FROM public.daily_progress
          UNION ALL
          SELECT ep.id, ep.employee_id, ep.progress_date, ep.work_summary, ep.hours_worked, ep.blockers, ep.created_at
          FROM public.employee_daily_progress ep
          WHERE NOT EXISTS (
            SELECT 1 FROM public.daily_progress dp WHERE dp.id = ep.id
          )
        )
        SELECT
          id,
          to_char(progress_date, 'YYYY-MM-DD') AS progress_date,
          work_summary,
          hours_worked::float8 AS hours_worked,
          blockers,
          created_at
        FROM combined_progress
        WHERE employee_id = $1
        ORDER BY progress_date DESC, created_at DESC
        LIMIT 5
      `,
      [member.id]
    ),
    pool.query(
      `
        SELECT
          l.id,
          t.name AS leave_type,
          to_char(l.start_date, 'YYYY-MM-DD') AS start_date,
          to_char(l.end_date, 'YYYY-MM-DD') AS end_date,
          l.status
        FROM public.employee_leaves l
        INNER JOIN public.employee_leave_types t
          ON t.id = l.leave_type_id
        WHERE l.employee_id = $1
        ORDER BY l.created_at DESC
        LIMIT 5
      `,
      [member.id]
    ),
  ]);

  return {
    ...member,
    recentTasks: tasksRes.rows,
    recentAttendance: attendanceRes.rows,
    recentProgress: progressRes.rows,
    recentLeaves: leavesRes.rows,
  };
};

module.exports = {
  getTeamByDepartment,
  getDesignationsByDepartment,
  getTeamMemberById,
};
