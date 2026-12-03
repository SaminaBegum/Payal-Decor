const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const managerOnly = require("../middleware/managerOnly");

const {
  getManagerTasks,
  createManagerTask,
  updateManagerTask,
  updateManagerTaskStatus,
} = require("../controllers/managerOperationsController");

// Every route requires authentication and the exact Manager role.
router.use(authMiddleware, managerOnly);

router.get("/", getManagerTasks);
router.post("/", createManagerTask);
router.put("/:id", updateManagerTask);
router.patch("/:id/status", updateManagerTaskStatus);

module.exports = router;
