const pool = require("../config/db"); // तुमच्या pool file चा path/नाव वापरा

const COLUMNS = `id, full_name AS name, email, mobile, role, department, is_active, last_login`;

exports.findAll = async () => {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM users ORDER BY id`);
  return rows;
};

exports.emailExists = async (email, excludeId = 0) => {
  const { rows } = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2",
    [email, excludeId]
  );
  return rows.length > 0;
};

exports.create = async ({ name, email, mobile, role, department, passwordHash, isActive }) => {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, mobile, role, department, password_hash, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${COLUMNS}`,
    [name, email, mobile, role, department, passwordHash, isActive]
  );
  return rows[0];
};

exports.update = async (id, { name, email, mobile, role, department, isActive, passwordHash }) => {
  const { rows } = await pool.query(
    `UPDATE users
        SET full_name = $1, email = $2, mobile = $3, role = $4, department = $5,
            is_active = $6, password_hash = COALESCE($7, password_hash), updated_at = NOW()
      WHERE id = $8
      RETURNING ${COLUMNS}`,
    [name, email, mobile, role, department, isActive, passwordHash || null, id]
  );
  return rows[0];
};

exports.setActive = async (id, isActive) => {
  const { rows } = await pool.query(
    `UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING ${COLUMNS}`,
    [isActive, id]
  );
  return rows[0];
};

exports.findAllRoles = async () => {
  const { rows } = await pool.query(
    "SELECT id, name, description FROM roles WHERE is_active = TRUE ORDER BY id"
  );
  return rows;
};
exports.findRolesWithCount = async () => {
  const { rows } = await pool.query(
    `SELECT r.id, r.name, r.description, r.is_active,
            COUNT(u.id)::int AS users
       FROM roles r
       LEFT JOIN users u ON u.role = r.name
      GROUP BY r.id
      ORDER BY r.id`
  );
  return rows;
};

exports.roleNameExists = async (name) => {
  const { rows } = await pool.query(
    "SELECT id FROM roles WHERE LOWER(name) = LOWER($1)",
    [name]
  );
  return rows.length > 0;
};

exports.createRole = async ({ name, description, isActive }) => {
  const { rows } = await pool.query(
    `INSERT INTO roles (name, description, is_active)
     VALUES ($1, $2, $3) RETURNING id, name, description, is_active, 0 AS users`,
    [name, description, isActive]
  );
  return rows[0];
};

exports.findRoleById = async (id) => {
  const { rows } = await pool.query("SELECT * FROM roles WHERE id = $1", [id]);
  return rows[0];
};

exports.countUsersWithRole = async (roleName) => {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS c FROM users WHERE role = $1",
    [roleName]
  );
  return rows[0].c;
};

exports.deleteRole = async (id) => {
  await pool.query("DELETE FROM roles WHERE id = $1", [id]);
};

exports.getPermissions = async (roleId) => {
  const { rows } = await pool.query(
    `SELECT module, can_view, can_create, can_edit, can_delete, can_approve
       FROM role_permissions WHERE role_id = $1`,
    [roleId]
  );
  return rows;
};

exports.savePermissions = async (roleId, permissions) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [module, p] of Object.entries(permissions)) {
      await client.query(
        `INSERT INTO role_permissions
           (role_id, module, can_view, can_create, can_edit, can_delete, can_approve)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (role_id, module) DO UPDATE SET
           can_view = EXCLUDED.can_view,
           can_create = EXCLUDED.can_create,
           can_edit = EXCLUDED.can_edit,
           can_delete = EXCLUDED.can_delete,
           can_approve = EXCLUDED.can_approve`,
        [roleId, module, !!p.view, !!p.create, !!p.edit, !!p.delete, !!p.approve]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
exports.findModuleSettings = async () => {
  const { rows } = await pool.query(
    "SELECT id, name, description, is_enabled AS enabled FROM module_settings ORDER BY sort_order, id"
  );
  return rows;
};

exports.setModuleEnabled = async (id, enabled) => {
  const { rows } = await pool.query(
    "UPDATE module_settings SET is_enabled = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, description, is_enabled AS enabled",
    [enabled, id]
  );
  return rows[0];
};