// routes/headerRoutes.js
const express = require("express");
const router = express.Router();
const c = require("../controllers/headerController");

router.get("/summary", c.getSummary);

router.post("/notifications/read-all", c.markAllNotificationsRead);
router.patch("/notifications/:id/read", c.markNotificationRead);
router.delete("/notifications/:id", c.deleteNotification);
router.delete("/notifications", c.clearNotifications);

router.post("/meetings", c.createMeeting);
router.patch("/meetings/:id/status", c.updateMeetingStatus);

router.post("/threads/ensure", c.ensureThread);
router.get("/threads/:id/messages", c.getMessages);
router.post("/threads/:id/messages", c.sendMessage);
router.post("/threads/:id/read", c.markThreadRead);

module.exports = router;