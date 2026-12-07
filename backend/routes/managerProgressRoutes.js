const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const managerOnly = require("../middleware/managerOnly");

const {
  getManagerProgress,
  getManagerProgressById,
} = require("../controllers/managerProgressController");

router.use(authMiddleware, managerOnly);

router.get("/", getManagerProgress);
router.get("/:id", getManagerProgressById);

module.exports = router;
