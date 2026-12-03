
const pool = require("../config/db");

// Resolve an active Manager and their department from the authenticated user.
const getManagerDepartment = async (userId) => {
  const result = await pool.query(
    `
      SELECT e.department
      FROM public.employees e
      INNER JOIN public.users u ON u.id = e.user_id
      WHERE e.user_id = $1
        AND LOWER(TRIM(u.role)) = 'manager'
        AND u.is_active = TRUE
        AND LOWER(TRIM(e.status)) = 'active'
        AND NULLIF(TRIM(e.department), '') IS NOT NULL
      LIMIT 1
    `,
    [userId]
  );

  return result.rows[0]?.department || null;
};

// A task is visible only when its assigned name uniquely identifies
// an active Employee account in the Manager's department.
const getTasksByDepartment = async (department) => {
  const result = await pool.query(
    `
      SELECT
        t.id,
        t."taskId",
        t.workstream,
        t."taskActivity",
        t.priority,
        t.employee,
        t."primaryResponsible",
        t."supportingRole",
        t."expectedDeliverable",
        t."targetDate",
        t.status,
        t.remarks,
        t.others,
        t."createdAt",
        t."updatedAt"
      FROM public.operation_tasks t
      INNER JOIN public.employees e
        ON LOWER(TRIM(e.full_name)) = LOWER(TRIM(t.employee))
        AND LOWER(TRIM(e.status)) = 'active'
      INNER JOIN public.users u
        ON u.id = e.user_id
        AND LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
      WHERE LOWER(TRIM(e.department)) = LOWER(TRIM($1))
        AND (
          SELECT COUNT(*)
          FROM public.employees matched
          INNER JOIN public.users matched_user
            ON matched_user.id = matched.user_id
            AND LOWER(TRIM(matched_user.role)) = 'employee'
            AND matched_user.is_active = TRUE
          WHERE LOWER(TRIM(matched.full_name)) = LOWER(TRIM(t.employee))
            AND LOWER(TRIM(matched.status)) = 'active'
        ) = 1
      ORDER BY t."taskId" ASC
    `,
    [department]
  );

  return result.rows;
};

// Resolve an assignment only if exactly one active Employee account
// with that name exists globally and belongs to this department.
const findAssignableEmployee = async (employeeName, department) => {
  const result = await pool.query(
    `
      SELECT e.id, e.full_name, e.department
      FROM public.employees e
      INNER JOIN public.users u
        ON u.id = e.user_id
        AND LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
      WHERE LOWER(TRIM(e.full_name)) = LOWER(TRIM($1))
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($2))
        AND LOWER(TRIM(e.status)) = 'active'
        AND (
          SELECT COUNT(*)
          FROM public.employees matched
          INNER JOIN public.users matched_user
            ON matched_user.id = matched.user_id
            AND LOWER(TRIM(matched_user.role)) = 'employee'
            AND matched_user.is_active = TRUE
          WHERE LOWER(TRIM(matched.full_name)) = LOWER(TRIM($1))
            AND LOWER(TRIM(matched.status)) = 'active'
        ) = 1
      LIMIT 1
    `,
    [employeeName, department]
  );

  return result.rows[0] || null;
};

// Verify that an existing task belongs to an active Employee
// in the Manager's department.
const getTaskByIdInDepartment = async (taskId, department) => {
  const result = await pool.query(
    `
      SELECT
        t.id,
        t."taskId",
        t.workstream,
        t."taskActivity",
        t.priority,
        t.employee,
        t."primaryResponsible",
        t."supportingRole",
        t."expectedDeliverable",
        t."targetDate",
        t.status,
        t.remarks,
        t.others,
        t."createdAt",
        t."updatedAt"
      FROM public.operation_tasks t
      INNER JOIN public.employees e
        ON LOWER(TRIM(e.full_name)) = LOWER(TRIM(t.employee))
        AND LOWER(TRIM(e.status)) = 'active'
      INNER JOIN public.users u
        ON u.id = e.user_id
        AND LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
      WHERE t.id = $1
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($2))
        AND (
          SELECT COUNT(*)
          FROM public.employees matched
          INNER JOIN public.users matched_user
            ON matched_user.id = matched.user_id
            AND LOWER(TRIM(matched_user.role)) = 'employee'
            AND matched_user.is_active = TRUE
          WHERE LOWER(TRIM(matched.full_name)) = LOWER(TRIM(t.employee))
            AND LOWER(TRIM(matched.status)) = 'active'
        ) = 1
      LIMIT 1
    `,
    [taskId, department]
  );

  return result.rows[0] || null;
};

module.exports = {
  getManagerDepartment,
  getTasksByDepartment,
  findAssignableEmployee,
  getTaskByIdInDepartment,
};
