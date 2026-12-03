const managerOperationsModel = require("../models/managerOperationsModel");
const managerTeamModel = require("../models/managerTeamModel");

const getManagerTeam = async (req, res) => {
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

    const employees = await managerTeamModel.getTeamByDepartment(department);

    return res.status(200).json({
      success: true,
      department,
      count: employees.length,
      employees,
    });
  } catch (error) {
    console.error("Manager team error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch department team.",
    });
  }
};

module.exports = {
  getManagerTeam,
};
