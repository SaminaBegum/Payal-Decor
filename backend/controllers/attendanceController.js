const {
  findActiveEmployeeByUserId,
  getTodayAttendance,
  checkIn,
  checkOut,
  getMyAttendance,
} = require("../models/attendanceModel");

const getMyAttendanceStatus = async (req, res) => {
  try {
    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const attendance = await getTodayAttendance(employee.id);

    return res.status(200).json({
      success: true,
      employee: {
        id: employee.id,
        full_name: employee.full_name,
      },
      attendance,
    });
  } catch (error) {
    console.error("Get attendance status error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load attendance status.",
    });
  }
};

const employeeCheckIn = async (req, res) => {
  try {
    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const attendance = await checkIn(employee.id, req.user.id);

    return res.status(201).json({
      success: true,
      message: "Checked in successfully.",
      attendance,
    });
  } catch (error) {
    console.error("Employee check-in error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to check in.",
    });
  }
};

const employeeCheckOut = async (req, res) => {
  try {
    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const attendance = await checkOut(employee.id, req.user.id);

    return res.status(200).json({
      success: true,
      message: "Checked out successfully.",
      attendance,
    });
  } catch (error) {
    console.error("Employee check-out error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to check out.",
    });
  }
};

const getAttendanceHistory = async (req, res) => {
  try {
    const employee = await findActiveEmployeeByUserId(req.user.id);

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee profile not found.",
      });
    }

    const attendance = await getMyAttendance(employee.id);

    return res.status(200).json({
      success: true,
      attendance,
    });
  } catch (error) {
    console.error("Attendance history error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load attendance history.",
    });
  }
};

module.exports = {
  getMyAttendanceStatus,
  employeeCheckIn,
  employeeCheckOut,
  getAttendanceHistory,
};
