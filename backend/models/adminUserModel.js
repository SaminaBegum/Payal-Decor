const pool = require("../config/db");

const ROLES = ["Admin", "Manager", "Employee"];
const ROLE_DESC = {
  Admin: "Full access to all modules",
  Manager: "Manage teams and approve work",
  Employee: "Access to own work portal",
};
const COLS =
  "id, full_name AS name, email, NULL::text AS mobile, role, department, is_active, NULL::timestamp AS last_login";

exports.ROLES = ROLES;
exports.roleNameById = (id) => ROLES[Number(id) - 1];

exports.findAll = async () => {
  const { rows } = await pool.query("SELECT " + COLS + " FROM users ORDER BY full_name");
  return rows;
};

exports.findById = async (id) => {
  const { rows } = await pool.query("SELECT " + COLS + " FROM users WHERE id::text = $1", [id]);
  return rows[0];
};

exports.emailExists = async (email, excludeId = null) => {
  const { rows } = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND ($2::text IS NULL OR id::text <> $2::text)",
    [email, excludeId]
  );
  return rows.length > 0;
};

exports.countActiveAdmins = async (excludeId) => {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS c FROM users WHERE role = 'Admin' AND is_active = TRUE AND id::text <> $1::text",
    [excludeId]
  );
  return rows[0].c;
};

exports.create = async ({ name, email, role, department, passwordHash, isActive }) => {
  const { rows } = await pool.query(
    "INSERT INTO users (full_name, email, role, department, password_hash, is_active, must_change_password) " +
      "VALUES ($1, $2, $3, $4, $5, $6, TRUE) RETURNING " + COLS,
    [name, email, role, department, passwordHash, isActive]
  );
  return rows[0];
};

exports.update = async (id, { name, email, role, department, isActive, passwordHash }) => {
  const { rows } = await pool.query(
    "UPDATE users SET full_name = $1, email = $2, role = $3, department = $4, is_active = $5, " +
      "password_hash = COALESCE($6, password_hash), " +
      "must_change_password = CASE WHEN $6::text IS NULL THEN must_change_password ELSE TRUE END, " +
      "updated_at = NOW() WHERE id::text = $7 RETURNING " + COLS,
    [name, email, role, department, isActive, passwordHash || null, id]
  );
  return rows[0];
};

exports.setActive = async (id, isActive) => {
  const { rows } = await pool.query(
    "UPDATE users SET is_active = $1, updated_at = NOW() WHERE id::text = $2 RETURNING " + COLS,
    [isActive, id]
  );
  return rows[0];
};

exports.findAllRoles = async () =>
  ROLES.map((name, i) => ({ id: i + 1, name, description: ROLE_DESC[name] }));

exports.findRolesWithCount = async () => {
  const { rows } = await pool.query(
    "SELECT role, COUNT(*)::int AS c FROM users GROUP BY role"
  );
  const counts = Object.fromEntries(rows.map((r) => [r.role, r.c]));
  return ROLES.map((name, i) => ({
    id: i + 1,
    name,
    description: ROLE_DESC[name],
    is_active: true,
    users: counts[name] || 0,
  }));
};

exports.getPermissions = async (roleName) => {
  const { rows } = await pool.query(
    "SELECT m.module_name AS module, p.can_view, p.can_create, p.can_edit, p.can_delete, p.can_approve " +
      "FROM role_permissions p JOIN erp_modules m ON m.module_key = p.module_key " +
      "WHERE p.role = $1 AND p.scope_type = 'all' AND p.department IS NULL",
    [roleName]
  );
  return rows;
};

exports.savePermissions = async (roleName, permissions) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mods = await client.query("SELECT module_key, module_name FROM erp_modules");
    const keyByName = Object.fromEntries(mods.rows.map((m) => [m.module_name, m.module_key]));
    for (const [moduleName, p] of Object.entries(permissions)) {
      const key = keyByName[moduleName];
      if (!key) continue;
      await client.query(
        "DELETE FROM role_permissions WHERE role = $1 AND module_key = $2 AND scope_type = 'all' AND department IS NULL",
        [roleName, key]
      );
      await client.query(
        "INSERT INTO role_permissions (role, module_key, scope_type, can_view, can_create, can_edit, can_delete, can_approve) " +
          "VALUES ($1, $2, 'all', $3, $4, $5, $6, $7)",
        [roleName, key, !!p.view, !!p.create, !!p.edit, !!p.delete, !!p.approve]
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
    "SELECT module_key AS id, module_name AS name, '' AS description, is_enabled AS enabled " +
      "FROM erp_modules ORDER BY created_at, module_key"
  );
  return rows;
};

exports.setModuleEnabled = async (key, enabled) => {
  const { rows } = await pool.query(
    "UPDATE erp_modules SET is_enabled = $1, updated_at = NOW() WHERE module_key = $2 " +
      "RETURNING module_key AS id, module_name AS name, '' AS description, is_enabled AS enabled",
    [enabled, key]
  );
  return rows[0];
};
