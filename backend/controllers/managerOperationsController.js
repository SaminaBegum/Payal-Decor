const operationsModel = require("../models/operationsModel");
const managerModel = require("../models/managerOperationsModel");
const notificationModel = require("../models/notificationModel");

const ALLOWED_STATUSES = [
  "Not Started",
  "In Progress",
  "Completed",
  "On Hold",
  "Blocked",
  "Pending",
  "Under Review",
];

const getDepartment = async (req) =>
  managerModel.getManagerDepartment(req.user.id);

const validateTask = (task, requireTaskId = true) => {
  const required = [
    ...(requireTaskId ? ["taskId"] : []),
    "workstream",
    "taskActivity",
    "priority",
    "primaryResponsible",
    "status",
  ];

  const missing = required.find(
    (field) =>
      task[field] === undefined ||
      task[field] === null ||
      String(task[field]).trim() === ""
  );

  if (missing) return `${missing} is required.`;
  if (!ALLOWED_STATUSES.includes(task.status)) return "Invalid task status.";

  return null;
};

const notifyEmployee = async (task, action) => {
  try {
    const employee = await managerModel.findAssignableEmployee(
      task.employee,
      task._department
    );

    if (!employee) return;

    await notificationModel.createNotification({
      employeeId: employee.id,
      title: action === "created" ? "New Task Assigned" : "Task Updated",
      message:
        action === "created"
          ? `A new task, ${task.taskId}: ${task.taskActivity}, has been assigned to you.`
          : `Your task, ${task.taskId}: ${task.taskActivity}, has been updated.`,
      type: "task",
      link: "/employee-tasks",
    });
  } catch (error) {
    console.error("Manager task notification error:", error);
  }
};

const prepareTask = async (task, department) => {
  const employeeName = String(task.employee || "").trim();

  if (!employeeName) {
    return { error: "An employee assignment is required." };
  }

  const employee = await managerModel.findAssignableEmployee(
    employeeName,
    department
  );

  if (!employee) {
    return {
      error: "Select an active Employee from your own department.",
    };
  }

  return { task: { ...task, employee: employee.full_name } };
};

const getManagerTasks = async (req, res) => {
  try {
    const department = await getDepartment(req);

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "No active Manager profile or department is linked to this login.",
      });
    }

    const tasks = await managerModel.getTasksByDepartment(department);

    return res.status(200).json({ success: true, tasks });
  } catch (error) {
    console.error("Manager tasks error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load department tasks.",
    });
  }
};

const createManagerTask = async (req, res) => {
  try {
    const department = await getDepartment(req);

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "Manager department access is unavailable.",
      });
    }

    const task = req.body || {};
    const validationError = validateTask(task, false);

    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const prepared = await prepareTask(task, department);

    if (prepared.error) {
      return res.status(403).json({ success: false, message: prepared.error });
    }

    const savedTask = await managerModel.createManagerTask(prepared.task);
    await notifyEmployee({ ...savedTask, _department: department }, "created");

    return res.status(201).json({
      success: true,
      message: "Department task created successfully.",
      task: savedTask,
    });

  } catch (error) {
    console.error("Manager create task error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Task ID conflict. Please try creating the task again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create department task.",
    });
  }
};



const updateManagerTask = async (req, res) => {
  try {
    const department = await getDepartment(req);

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "Manager department access is unavailable.",
      });
    }

    const existing = await managerModel.getTaskByIdInDepartment(
      req.params.id,
      department
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Department task not found.",
      });
    }

    const task = req.body || {};
    const validationError = validateTask(task);

    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const prepared = await prepareTask(task, department);

    if (prepared.error) {
      return res.status(403).json({ success: false, message: prepared.error });
    }

   const savedTask = await operationsModel.updateTask(
  req.params.id,
  {
    ...prepared.task,
    taskId: existing.taskId,
  }
);

    if (!savedTask) {
      return res.status(404).json({
        success: false,
        message: "Department task not found.",
      });
    }

    await notifyEmployee({ ...savedTask, _department: department }, "updated");

    return res.status(200).json({
      success: true,
      message: "Department task updated successfully.",
      task: savedTask,
    });
  } catch (error) {
    console.error("Manager update task error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update department task.",
    });
  }
};

const updateManagerTaskStatus = async (req, res) => {
  try {
    const department = await getDepartment(req);

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "Manager department access is unavailable.",
      });
    }

    const { status } = req.body || {};

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task status.",
      });
    }

    const existing = await managerModel.getTaskByIdInDepartment(
      req.params.id,
      department
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Department task not found.",
      });
    }

    const updatedTask = await operationsModel.updateTaskStatus(
      req.params.id,
      status
    );

    if (!updatedTask) {
      return res.status(404).json({
        success: false,
        message: "Department task not found.",
      });
    }

    await notifyEmployee(
      { ...updatedTask, _department: department },
      "updated"
    );

    return res.status(200).json({
      success: true,
      message: "Task status updated successfully.",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Manager task status error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update task status.",
    });
  }
};

module.exports = {
  getManagerTasks,
  createManagerTask,
  updateManagerTask,
  updateManagerTaskStatus,
};
