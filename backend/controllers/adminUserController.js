const bcrypt = require("bcryptjs"); // login मध्ये bcrypt वापरले असेल तर "bcrypt" लिहा
const model = require("../models/adminUserModel");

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
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return "Valid email is required.";
  if (!mobile || !/^\d{10}$/.test(mobile)) return "Mobile number must be 10 digits.";
  if (!role) return "Role is required.";
  return null;
};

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
    const error = validate(req.body);
    if (error) return res.status(400).json({ message: error });
    if (!password || password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    if (await model.emailExists(email))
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

exports.updateUser = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, email, mobile, role, department, password, status } = req.body;
    const error = validate(req.body);
    if (error) return res.status(400).json({ message: error });
    if (password && password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    if (await model.emailExists(email, id))
      return res.status(409).json({ message: "A user with this email already exists." });

    const user = await model.update(id, {
      name: name.trim(),
      email: email.trim(),
      mobile,
      role,
      department,
      isActive: status !== "Inactive",
      passwordHash: password ? await bcrypt.hash(password, 10) : null,
    });
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(toDto(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update user." });
  }
};

exports.toggleStatus = async (req, res) => {
  try {
    const user = await model.setActive(Number(req.params.id), !!req.body.isActive);
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(toDto(user));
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
  try {
    const { name, description, status } = req.body;
    if (!name || !name.trim())
      return res.status(400).json({ message: "Role name is required." });
    if (await model.roleNameExists(name.trim()))
      return res.status(409).json({ message: "This role already exists." });
    const role = await model.createRole({
      name: name.trim(),
      description: (description || "").trim() || "No description provided",
      isActive: status !== "Inactive",
    });
    res.status(201).json(roleDto(role));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create role." });
  }
};

exports.deleteRole = async (req, res) => {
  try {
    const role = await model.findRoleById(Number(req.params.id));
    if (!role) return res.status(404).json({ message: "Role not found." });
    if (role.name === "Admin")
      return res.status(400).json({ message: "Admin role cannot be deleted." });
    if ((await model.countUsersWithRole(role.name)) > 0)
      return res
        .status(400)
        .json({ message: "Users are assigned to this role. Reassign them first." });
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