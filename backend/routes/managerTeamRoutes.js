const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const managerOnly = require("../middleware/managerOnly");

const {
  getManagerTeam,
  getManagerTeamMemberById,
} = require("../controllers/managerTeamController");

router.use(authMiddleware, managerOnly);

router.get("/", getManagerTeam);
router.get("/:id", getManagerTeamMemberById);

module.exports = router;
