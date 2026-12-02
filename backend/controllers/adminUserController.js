const bcrypt = require("bcryptjs");
const model = require("../models/adminUserModel");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const ALLOWED_ROLES = ["Admin", "Manager", "Employee"];
const MIN_PASSWORD = 8;

const toDto = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  mobile: u.mobile,
  role: u.role,
  department: u.department,
  status: u.is_active ? "Active" : "Inactive",
  lastLogin: u.last_login,
});

const validate = ({ name, email, mobile, role }) => {
  if (!name || !name.trim()) return "Full name is required.";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return "Valid email is required.";
  if (!mobile || !/^\d{10}$/.test(mobile)) return "Mobile number must be 10 digits.";
  if (!ALLOWED_ROLES.includes(role)) return "Role must be Admin, Manager or Employee.";
  return null;
};

const passwordError = (p) =>
  !p || p.length < MIN_PASSWORD ? "Password must be at least " + MIN_PASSWORD + " characters." : null;

exports.getUsers = async (req, res) => {
  try {
    res.json((await model.findAll()).map(toDto));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load users." });
  }
};

exports.getRoles = async (req, res) => {
  try {
    res.json(await model.findAllRoles());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load roles." });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, mobile, role, department, password, status } = req.body;
    const error = validate(req.body) || passwordError(password);
    if (error) return res.status(400).json({ message: error });
    if (await model.emailExists(email.trim()))
      return res.status(409).json({ message: "A user with this email already exists." });

    const user = await model.create({
      name: name.trim(),
      email: email.trim(),
      mobile,
      role,
      department,
      passwordHash: await bcrypt.hash(password, 10),
      isActive: status !== "Inactive",
    });
    res.status(201).json(toDto(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create user." });
  }
};

const lastAdminBlocked = async (existing, newRole, newActive) => {
  const losesAdmin = existing.role === "Admin" && existing.is_active && (newRole !== "Admin" || !newActive);
  return losesAdmin && (await model.countActiveAdmins(existing.id)) === 0;
};

exports.updateUser = async (req, res) => {
  try {
    const id = req.params.id;
    if (!UUID_RE.test(id)) return res.status(400).json({ message: "Invalid user id." });
    const { name, email, mobile, role, department, password, status } = req.body;
    const error = validate(req.body) || (password ? passwordError(password) : null);
    if (error) return res.status(400).json({ message: error });

    const existing = await model.findById(id);
    if (!existing) return res.status(404).json({ message: "User not found." });
    if (await model.emailExists(email.trim(), id))
      return res.status(409).json({ message: "A user with this email already exists." });
    const isActive = status !== "Inactive";
    if (await lastAdminBlocked(existing, role, isActive))
      return res.status(400).json({ message: "At least one active Admin must remain." });

    const user = await model.update(id, {
      name: name.trim(),
      email: email.trim(),
      mobile,
      role,
      department,
      isActive,
      passwordHash: password ? await bcrypt.hash(password, 10) : null,
    });
    res.json(toDto(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update user." });
  }
};

exports.toggleStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!UUID_RE.test(id)) return res.status(400).json({ message: "Invalid user id." });
    const existing = await model.findById(id);
    if (!existing) return res.status(404).json({ message: "User not found." });
    const isActive = !!req.body.isActive;
    if (await lastAdminBlocked(existing, existing.role, isActive))
      return res.status(400).json({ message: "At least one active Admin must remain." });
    res.json(toDto(await model.setActive(id, isActive)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update status." });
  }
};

const roleDto = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  status: r.is_active ? "Active" : "Inactive",
  users: r.users,
});

exports.getRolesFull = async (req, res) => {
  try {
    res.json((await model.findRolesWithCount()).map(roleDto));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load roles." });
  }
};

exports.createRole = async (req, res) => {
  return res.status(400).json({ message: "Only Admin, Manager and Employee roles are supported for now." });
};

exports.deleteRole = async (req, res) => {
  try {
    const role = await model.findRoleById(Number(req.params.id));
    if (!role) return res.status(404).json({ message: "Role not found." });
    if (ALLOWED_ROLES.includes(role.name))
      return res.status(400).json({ message: "Built-in roles cannot be deleted." });
    if ((await model.countUsersWithRole(role.name)) > 0)
      return res.status(400).json({ message: "Users are assigned to this role. Reassign them first." });
    await model.deleteRole(role.id);
    res.json({ message: "Role deleted." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete role." });
  }
};

exports.getRolePermissions = async (req, res) => {
  try {
    const rows = await model.getPermissions(Number(req.params.id));
    const result = {};
    rows.forEach((r) => {
      result[r.module] = {
        view: r.can_view,
        create: r.can_create,
        edit: r.can_edit,
        delete: r.can_delete,
        approve: r.can_approve,
      };
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load permissions." });
  }
};

exports.saveRolePermissions = async (req, res) => {
  try {
    const role = await model.findRoleById(Number(req.params.id));
    if (!role) return res.status(404).json({ message: "Role not found." });
    if (role.name === "Admin")
      return res.status(400).json({ message: "Admin permissions cannot be changed." });
    await model.savePermissions(role.id, req.body.permissions || {});
    res.json({ message: "Permissions saved." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save permissions." });
  }
};

exports.getModuleSettings = async (req, res) => {
  try {
    res.json(await model.findModuleSettings());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load module settings." });
  }
};

exports.toggleModuleSetting = async (req, res) => {
  try {
    const item = await model.setModuleEnabled(Number(req.params.id), !!req.body.enabled);
    if (!item) return res.status(404).json({ message: "Module not found." });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update module." });
  }
};
