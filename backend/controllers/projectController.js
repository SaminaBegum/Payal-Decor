const {
  getAllProjects,
  getProjectCustomers,
  createProject,
  updateProject,
  deleteProject,
} = require("../models/projectModel");
const notify = require("../utils/notify");

const listProjects = async (req, res) => {
  try {
    const projects = await getAllProjects(req.query.status);
    res.status(200).json({ success: true, projects });
  } catch (error) {
    console.error("List projects error:", error);
    res.status(500).json({ success: false, message: "Failed to load projects" });
  }
};

const listProjectCustomers = async (req, res) => {
  try {
    const customers = await getProjectCustomers();
    res.status(200).json({ success: true, customers });
  } catch (error) {
    console.error("List project customers error:", error);
    res.status(500).json({ success: false, message: "Failed to load customers" });
  }
};

const addProject = async (req, res) => {
  try {
    if (!req.body.name || !String(req.body.name).trim()) {
      return res.status(400).json({ success: false, message: "Project name is required" });
    }
    const project = await createProject(req.body);
    res.status(201).json({ success: true, project });
  } catch (error) {
    console.error("Create project error:", error);
    res.status(500).json({ success: false, message: "Failed to create project" });
  }
};

const editProject = async (req, res) => {
  try {
    if (!req.body.name || !String(req.body.name).trim()) {
      return res.status(400).json({ success: false, message: "Project name is required" });
    }
    const id = String(req.params.id);
    const before = (await getAllProjects()).find((p) => String(p.id) === id);
    const project = await updateProject(id, req.body);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    const isDone = (p) => /complete/i.test(String(p?.status || ""));
    if (isDone(project) && !isDone(before)) {
      await notify({
        title: "Project Completed",
        message: `Project "${project.name || req.body.name}" was marked completed.`,
        category: "production",
        actionText: "View Projects",
        actionUrl: "/projects",
      });
    }

    res.status(200).json({ success: true, project });
  } catch (error) {
    console.error("Update project error:", error);
    res.status(500).json({ success: false, message: "Failed to update project" });
  }
};

const removeProject = async (req, res) => {
  try {
    const deleted = await deleteProject(String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    res.status(200).json({ success: true, message: "Project deleted" });
  } catch (error) {
    console.error("Delete project error:", error);
    res.status(500).json({ success: false, message: "Failed to delete project" });
  }
};

module.exports = {
  listProjects,
  listProjectCustomers,
  addProject,
  editProject,
  removeProject,
};
