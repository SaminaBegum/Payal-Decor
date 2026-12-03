const managerOperationsModel = require("../models/managerOperationsModel");
const managerProgressModel = require("../models/managerProgressModel");

const getManagerProgress = async (req, res) => {
  try {
    const department = await managerOperationsModel.getManagerDepartment(
      req.user.id
    );

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "No active department is assigned to this Manager.",
      });
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 500)
      : 100;

    const progress = await managerProgressModel.getProgressByDepartment(
      department,
      limit
    );

    return res.status(200).json({
      success: true,
      department,
      count: progress.length,
      progress,
    });
  } catch (error) {
    console.error("Manager progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch department progress.",
    });
  }
};

module.exports = {
  getManagerProgress,
};
