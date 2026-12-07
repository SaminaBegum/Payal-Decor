const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const managerOnly = require("../middleware/managerOnly");
const {
  getManagerLeaves,
} = require("../controllers/managerLeaveController");

router.use(authMiddleware, managerOnly);

router.get("/", getManagerLeaves);

module.exports = router;
