const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
  listEmployeeProjects,
  addEmployeeProject,
  patchEmployeeProjectStatus,
  patchEmployeeProjectDeliverables,
  postEmployeeProjectNote,
  removeEmployeeProject,
} = require("../controllers/employeeProjectController");

// All endpoints require authenticated user
router.use(authMiddleware);

router.get("/", listEmployeeProjects);
router.post("/", addEmployeeProject);
router.patch("/:id/status", patchEmployeeProjectStatus);
router.patch("/:id/deliverables", patchEmployeeProjectDeliverables);
router.post("/:id/notes", postEmployeeProjectNote);
router.delete("/:id", removeEmployeeProject);

module.exports = router;
