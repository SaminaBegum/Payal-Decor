const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  submitDailyProgress,
  getDailyProgressList,
  removeDailyProgress,
} = require("../controllers/dailyProgressController");

router.use(authMiddleware);

router.get("/", roleMiddleware("Employee", "Admin", "Manager"), getDailyProgressList);
router.post("/", roleMiddleware("Employee"), submitDailyProgress);
router.delete("/:id", roleMiddleware("Employee", "Admin", "Manager"), removeDailyProgress);

module.exports = router;
