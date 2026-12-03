const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  listProjects,
  listProjectCustomers,
  addProject,
  editProject,
  removeProject,
} = require("../controllers/projectController");

router.get("/customers", authMiddleware, roleMiddleware("Admin", "Manager"), listProjectCustomers);
router.get("/", listProjects);
router.post("/", addProject);
router.put("/:id", editProject);
router.delete("/:id", removeProject);

module.exports = router;
