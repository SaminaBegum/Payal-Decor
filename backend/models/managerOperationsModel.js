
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
// Create a Manager task with a globally generated PD task ID.
const createManagerTask = async (task) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize Manager task creation to prevent duplicate generated IDs.
    await client.query("SELECT pg_advisory_xact_lock($1)", [520261204]);

    const idResult = await client.query(`
      SELECT COALESCE(
        MAX(
          CASE
            WHEN UPPER(TRIM("taskId")) ~ '^PD-[0-9]+$'
            THEN SUBSTRING(UPPER(TRIM("taskId")) FROM 4)::BIGINT
          END
        ),
        0
      ) AS highest_id
      FROM public.operation_tasks
    `);

    const nextId = Number(idResult.rows[0].highest_id) + 1;
    const taskId = `PD-${String(nextId).padStart(3, "0")}`;

    const result = await client.query(
      `
        INSERT INTO public.operation_tasks (
          id,
          "taskId",
          workstream,
          "taskActivity",
          priority,
          employee,
          "primaryResponsible",
          "supportingRole",
          "expectedDeliverable",
          "targetDate",
          status,
          remarks,
          others,
          "createdAt",
          "updatedAt"
        )
        VALUES (
          gen_random_uuid(),
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
        RETURNING *
      `,
      [
        taskId,
        task.workstream,
        task.taskActivity,
        task.priority,
        task.employee || null,
        task.primaryResponsible,
        task.supportingRole || null,
        task.expectedDeliverable || null,
        task.targetDate || null,
        task.status,
        task.remarks || null,
        task.others || null,
      ]
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
module.exports = {
  getManagerDepartment,
  getTasksByDepartment,
  findAssignableEmployee,
  getTaskByIdInDepartment,
   createManagerTask,
};
