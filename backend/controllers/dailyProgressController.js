const {
  findActiveEmployeeByUserId,
  createDailyProgress,
  getDailyProgressByEmployee,
  getAllDailyProgress,
  deleteDailyProgress,
} = require("../models/dailyProgressModel");

const isAdminOrManager = (req) => {
  const role = String(req.user?.role || "").trim().toLowerCase();
  return role === "admin" || role === "manager";
};

const submitDailyProgress = async (req, res) => {
  try {
    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const {
      work_summary,
      completed_work,
      pending_work,
      blockers,
      hours_worked,
    } = req.body || {};

    if (typeof work_summary !== "string" || !work_summary.trim()) {
      return res.status(400).json({
        success: false,
        message: "Work summary is required.",
      });
    }

    let normalizedHours = null;

    if (
      hours_worked !== undefined &&
      hours_worked !== null &&
      hours_worked !== ""
    ) {
      normalizedHours = Number(hours_worked);

      if (
        !Number.isFinite(normalizedHours) ||
        normalizedHours < 0 ||
        normalizedHours > 24
      ) {
        return res.status(400).json({
          success: false,
          message: "Hours worked must be between 0 and 24.",
        });
      }
    }

    const optionalFields = {
      completed_work,
      pending_work,
      blockers,
    };

    for (const [field, value] of Object.entries(optionalFields)) {
      if (value !== undefined && value !== null && typeof value !== "string") {
        return res.status(400).json({
          success: false,
          message: `${field} must be text.`,
        });
      }
    }

    const progress = await createDailyProgress(employee.id, {
      work_summary: work_summary.trim(),
      completed_work: completed_work ? completed_work.trim() : null,
      pending_work: pending_work ? pending_work.trim() : null,
      blockers: blockers ? blockers.trim() : null,
      hours_worked: normalizedHours,
    });

    return res.status(201).json({
      success: true,
      message: "Daily progress submitted successfully.",
      progress,
    });
  } catch (error) {
    console.error("Submit daily progress error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to submit daily progress.",
    });
  }
};

const getDailyProgressList = async (req, res) => {
  try {
    if (isAdminOrManager(req)) {
      const progress = await getAllDailyProgress();
      return res.status(200).json({
        success: true,
        progress,
      });
    }

    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const progress = await getDailyProgressByEmployee(employee.id);

    return res.status(200).json({
      success: true,
      employee: {
        id: employee.id,
        full_name: employee.full_name,
      },
      progress,
    });
  } catch (error) {
    console.error("List daily progress error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load daily progress history.",
    });
  }
};

const removeDailyProgress = async (req, res) => {
  try {
    const { id } = req.params;

    if (isAdminOrManager(req)) {
      const deleted = await deleteDailyProgress(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: "Daily progress report not found.",
        });
      }
      return res.status(200).json({
        success: true,
        message: "Daily progress report deleted.",
      });
    }

    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const deleted = await deleteDailyProgress(id, employee.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Daily progress report not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Daily progress report deleted.",
    });
  } catch (error) {
    console.error("Delete daily progress error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete daily progress report.",
    });
  }
};

module.exports = {
  submitDailyProgress,
  getDailyProgressList,
  removeDailyProgress,
};
