const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  getMyProfile,
  updateMyPersonalInfo,
  uploadMyProfilePhoto,
} = require("../controllers/employeeProfileController");

// Employee-only self-service profile endpoints
router.use(authMiddleware);
router.use(roleMiddleware("Employee"));

router.get("/", getMyProfile);
router.put("/", updateMyPersonalInfo);
router.patch("/photo", uploadMyProfilePhoto);

module.exports = router;
