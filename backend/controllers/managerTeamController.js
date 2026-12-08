const managerOperationsModel = require("../models/managerOperationsModel");
const managerTeamModel = require("../models/managerTeamModel");

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

    const { search, designation } = req.query || {};
    const filters = {
      search: typeof search === "string" ? search.trim() : "",
      designation: typeof designation === "string" ? designation.trim() : "All",
    };

    const [employees, designations] = await Promise.all([
      managerTeamModel.getTeamByDepartment(department, filters),
      managerTeamModel.getDesignationsByDepartment(department),
    ]);

    const summary = {
      totalEmployees: employees.length,
      presentToday: employees.filter(
        (e) =>
          e.today_attendance_status === "Present" ||
          e.today_attendance_status === "Checked Out"
      ).length,
      totalActiveTasks: employees.reduce(
        (acc, e) => acc + Number(e.active_tasks || 0),
        0
      ),
      completedTasks: employees.reduce(
        (acc, e) => acc + Number(e.completed_tasks || 0),
        0
      ),
      pendingLeaves: employees.reduce(
        (acc, e) => acc + Number(e.pending_leaves || 0),
        0
      ),
      designationsCount: designations.length,
    };

    return res.status(200).json({
      success: true,
      department,
      count: employees.length,
      summary,
      designations,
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

const getManagerTeamMemberById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !UUID_RE.test(String(id).trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid employee ID is required.",
      });
    }

    const department = await managerOperationsModel.getManagerDepartment(
      req.user.id
    );

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "No active department is assigned to this Manager.",
      });
    }

    const employee = await managerTeamModel.getTeamMemberById(
      String(id).trim(),
      department
    );

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Active employee not found in your department.",
      });
    }

    return res.status(200).json({
      success: true,
      department,
      employee,
    });
  } catch (error) {
    console.error("Manager team detail error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch team member details.",
    });
  }
};

module.exports = {
  getManagerTeam,
  getManagerTeamMemberById,
};
