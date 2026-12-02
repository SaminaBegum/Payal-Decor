const pool = require("../config/db");
const {
  ALLOWED_STATUSES,
  ALLOWED_STAGES,
  getAllEmployeeProjects,
  getProjectsForEmployee,
  getEmployeeProjectById,
  createEmployeeProject,
  updateEmployeeProjectStatus,
  updateEmployeeProjectDeliverables,
  addEmployeeProjectNote,
  deleteEmployeeProject,
} = require("../models/employeeProjectModel");

const isAdminOrManager = (req) => {
  const role = String(req.user?.role || "").trim().toLowerCase();
  return role === "admin" || role === "manager";
};

const isEmployee = (req) =>
  String(req.user?.role || "").trim().toLowerCase() === "employee";

const resolveEmployeeContext = async (req) => {
  const userId = req.user?.id || null;
  const email = req.user?.email || "";

  let emp = null;
  if (userId) {
    const res = await pool.query(
      `
      SELECT id, user_id, full_name, email, status
      FROM public.employees
      WHERE user_id = $1
         OR (LOWER(email) = LOWER($2) AND $2 <> '')
      LIMIT 1
      `,
      [userId, email]
    );
    emp = res.rows[0] || null;
  }

  return {
    userId,
    employeeId: emp ? emp.id : null,
    employeeName: (emp && emp.full_name) || req.user?.name || "Employee",
  };
};

const canEmployeeAccessProject = (project, ctx) => {
  if (!project) return false;
  if (project.userId && ctx.userId && project.userId === ctx.userId) {
    return true;
  }
  if (project.employeeId && ctx.employeeId && project.employeeId === ctx.employeeId) {
    return true;
  }
  const assignedName = String(project.assignedToName || "").trim().toLowerCase();
  if (
    ctx.employeeName &&
    assignedName &&
    assignedName === ctx.employeeName.trim().toLowerCase()
  ) {
    return true;
  }
  if (!project.userId && !project.employeeId && (!assignedName || assignedName === "all")) {
    return true;
  }
  return false;
};

// GET /api/employee-projects
const listEmployeeProjects = async (req, res) => {
  try {
    if (isAdminOrManager(req)) {
      const projects = await getAllEmployeeProjects();
      return res.status(200).json({ success: true, projects });
    }

    if (!isEmployee(req)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view employee projects.",
      });
    }

    const ctx = await resolveEmployeeContext(req);
    const projects = await getProjectsForEmployee(ctx);

    return res.status(200).json({ success: true, projects });
  } catch (error) {
    console.error("List employee projects error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load employee projects.",
    });
  }
};

// POST /api/employee-projects (Admin/Manager)
const addEmployeeProject = async (req, res) => {
  try {
    if (!isAdminOrManager(req)) {
      return res.status(403).json({
        success: false,
        message: "Only Admin or Manager can create employee projects.",
      });
    }

    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required.",
      });
    }

    const project = await createEmployeeProject(req.body);
    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project,
    });
  } catch (error) {
    console.error("Create employee project error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create employee project.",
    });
  }
};

// PATCH /api/employee-projects/:id/status
const patchEmployeeProjectStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, stage, progress, nextMilestone } = req.body || {};

    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(", ")}`,
      });
    }

    if (stage !== undefined && !ALLOWED_STAGES.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: `Invalid stage. Allowed values: ${ALLOWED_STAGES.join(", ")}`,
      });
    }

    const existing = await getEmployeeProjectById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!isAdminOrManager(req)) {
      if (!isEmployee(req)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to update this project.",
        });
      }
      const ctx = await resolveEmployeeContext(req);
      if (!canEmployeeAccessProject(existing, ctx)) {
        return res.status(403).json({
          success: false,
          message: "You can only update projects assigned to you.",
        });
      }
    }

    const updated = await updateEmployeeProjectStatus(id, {
      status,
      stage,
      progress,
      nextMilestone,
    });

    return res.status(200).json({
      success: true,
      message: `Project ${updated.code} status updated to ${updated.status}.`,
      project: updated,
    });
  } catch (error) {
    console.error("Update employee project status error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update project status.",
    });
  }
};

// PATCH /api/employee-projects/:id/deliverables
const patchEmployeeProjectDeliverables = async (req, res) => {
  try {
    const { id } = req.params;
    const { deliverables } = req.body || {};

    if (!Array.isArray(deliverables)) {
      return res.status(400).json({
        success: false,
        message: "deliverables array is required.",
      });
    }

    const existing = await getEmployeeProjectById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!isAdminOrManager(req)) {
      if (!isEmployee(req)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to update this project.",
        });
      }
      const ctx = await resolveEmployeeContext(req);
      if (!canEmployeeAccessProject(existing, ctx)) {
        return res.status(403).json({
          success: false,
          message: "You can only update projects assigned to you.",
        });
      }
    }

    const updated = await updateEmployeeProjectDeliverables(id, deliverables);

    return res.status(200).json({
      success: true,
      message: `Deliverables updated (${updated.progress}% complete).`,
      project: updated,
    });
  } catch (error) {
    console.error("Update deliverables error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update deliverables.",
    });
  }
};

// POST /api/employee-projects/:id/notes
const postEmployeeProjectNote = async (req, res) => {
  try {
    const { id } = req.params;
    const { note } = req.body || {};

    if (!note || !String(note).trim()) {
      return res.status(400).json({
        success: false,
        message: "Note text is required.",
      });
    }

    const existing = await getEmployeeProjectById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    let authorLabel = req.user?.name || "Team Member";
    if (!isAdminOrManager(req)) {
      if (!isEmployee(req)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to comment on this project.",
        });
      }
      const ctx = await resolveEmployeeContext(req);
      if (!canEmployeeAccessProject(existing, ctx)) {
        return res.status(403).json({
          success: false,
          message: "You can only update projects assigned to you.",
        });
      }
      authorLabel = ctx.employeeName;
    }

    const nowLabel = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    const updated = await addEmployeeProjectNote(id, {
      id: `u-${Date.now()}`,
      author: authorLabel,
      timestamp: nowLabel,
      note: String(note).trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Site update note posted.",
      project: updated,
    });
  } catch (error) {
    console.error("Post project note error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to post note.",
    });
  }
};

// DELETE /api/employee-projects/:id (Admin/Manager)
const removeEmployeeProject = async (req, res) => {
  try {
    if (!isAdminOrManager(req)) {
      return res.status(403).json({
        success: false,
        message: "Only Admin or Manager can delete employee projects.",
      });
    }

    const deleted = await deleteEmployeeProject(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully.",
    });
  } catch (error) {
    console.error("Delete employee project error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete project.",
    });
  }
};

module.exports = {
  listEmployeeProjects,
  addEmployeeProject,
  patchEmployeeProjectStatus,
  patchEmployeeProjectDeliverables,
  postEmployeeProjectNote,
  removeEmployeeProject,
};
