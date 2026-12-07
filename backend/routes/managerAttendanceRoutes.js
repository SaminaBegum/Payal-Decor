const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const managerOnly = require("../middleware/managerOnly");

const {
  getManagerAttendanceOverview,
  getManagerMonthlyAttendance,
} = require("../controllers/managerAttendanceController");

router.use(authMiddleware, managerOnly);

router.get("/", getManagerAttendanceOverview);
router.post("/monthly", getManagerMonthlyAttendance);

module.exports = router;
