const managerLeaveModel = require("../models/managerLeaveModel");
const {
  getManagerDepartment,
} = require("../models/managerOperationsModel");

const getManagerLeaves = async (req, res) => {
  try {
    const status = req.query.status || "All";

    const allowedStatuses = [
      "All",
      "Pending",
      "Approved",
      "Rejected",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid leave status filter.",
      });
    }

    const department = await getManagerDepartment(req.user.id);

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "No active department is linked to this Manager account.",
      });
    }

    const leaves = await managerLeaveModel.getManagerLeaves(
      department,
      status
    );

    return res.status(200).json({
      success: true,
      department,
      count: leaves.length,
      leaves,
    });
  } catch (error) {
    console.error("Get manager leaves error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load department leave applications.",
    });
  }
};

module.exports = {
  getManagerLeaves,
};
