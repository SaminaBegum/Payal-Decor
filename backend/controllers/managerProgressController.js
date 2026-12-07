const managerOperationsModel = require("../models/managerOperationsModel");
const managerProgressModel = require("../models/managerProgressModel");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

    const {
      employeeId,
      startDate,
      endDate,
      search,
      hasBlockers,
      limit: rawLimit,
    } = req.query || {};

    if (startDate && !DATE_RE.test(String(startDate))) {
      return res.status(400).json({
        success: false,
        message: "startDate must be in YYYY-MM-DD format.",
      });
    }

    if (endDate && !DATE_RE.test(String(endDate))) {
      return res.status(400).json({
        success: false,
        message: "endDate must be in YYYY-MM-DD format.",
      });
    }

    if (employeeId && !UUID_RE.test(String(employeeId).trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid employeeId filter.",
      });
    }

    const requestedLimit = Number.parseInt(rawLimit, 10);
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 500)
      : 100;

    const filters = {
      employeeId: employeeId ? String(employeeId).trim() : "",
      startDate: startDate ? String(startDate).trim() : "",
      endDate: endDate ? String(endDate).trim() : "",
      search: search ? String(search).trim() : "",
      hasBlockers: String(hasBlockers || "").toLowerCase() === "true",
      limit,
    };

    const [progress, summaryBundle] = await Promise.all([
      managerProgressModel.getProgressByDepartment(department, filters),
      managerProgressModel.getProgressSummaryByDepartment(department),
    ]);

    return res.status(200).json({
      success: true,
      department,
      count: progress.length,
      summary: summaryBundle.summary,
      teamSummary: summaryBundle.teamSummary,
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

const getManagerProgressById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !UUID_RE.test(String(id).trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid progress report ID is required.",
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

    const entry = await managerProgressModel.getProgressEntryById(
      String(id).trim(),
      department
    );

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Progress report not found in your department.",
      });
    }

    return res.status(200).json({
      success: true,
      department,
      progress: entry,
    });
  } catch (error) {
    console.error("Manager progress detail error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch progress report details.",
    });
  }
};

module.exports = {
  getManagerProgress,
  getManagerProgressById,
};
