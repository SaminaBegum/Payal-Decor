const pool = require("../config/db");

const getTeamByDepartment = async (department) => {
  const result = await pool.query(
    `
      SELECT
        e.id,
        e.full_name,
        e.email,
        e.designation,
        e.department
      FROM public.employees e
      INNER JOIN public.users u
        ON u.id = e.user_id
      WHERE LOWER(TRIM(u.role)) = 'employee'
        AND u.is_active = TRUE
        AND LOWER(TRIM(e.status)) = 'active'
        AND LOWER(TRIM(e.department)) = LOWER(TRIM($1))
      ORDER BY e.full_name ASC
    `,
    [department]
  );

  return result.rows;
};

module.exports = {
  getTeamByDepartment,
};
