const pool = require("../config/db");

// Manager: view leave applications submitted by active Employees
// belonging to the Manager's department.
const getManagerLeaves = async (department, status = "All") => {
  const result = await pool.query(
    `
      SELECT
        l.*,
        e.full_name,
        e.email,
        e.department,
        e.designation,
        t.name AS leave_type,
        t.is_paid,
        u.full_name AS reviewer_name
      FROM public.employee_leaves l
      INNER JOIN public.employees e
        ON e.id = l.employee_id
        AND LOWER(TRIM(e.status)) = 'active'
      INNER JOIN public.users employee_user
        ON employee_user.id = e.user_id
        AND LOWER(TRIM(employee_user.role)) = 'employee'
        AND employee_user.is_active = TRUE
      INNER JOIN public.employee_leave_types t
        ON t.id = l.leave_type_id
      LEFT JOIN public.users u
        ON u.id = l.reviewed_by
      WHERE LOWER(TRIM(e.department)) = LOWER(TRIM($1))
        AND ($2 = 'All' OR l.status = $2)
      ORDER BY
        CASE WHEN l.status = 'Pending' THEN 0 ELSE 1 END,
        l.created_at DESC
    `,
    [department, status]
  );

  return result.rows;
};

module.exports = {
  getManagerLeaves,
};
