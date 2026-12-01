const express = require("express");
const router = express.Router();
const c = require("../controllers/systemSettingsController");

router.get("/", c.getSettings);
router.put("/", c.updateSettings);

router.get("/company", c.getCompany);
router.put("/company", c.updateCompany);

["notifications", "security", "audit", "integrations"].forEach((name) => {
  router.get("/" + name, c.getSection(name));
  router.put("/" + name, c.updateSection(name));
});
router.get("/audit-logs", c.getAuditLogs);

module.exports = router;


