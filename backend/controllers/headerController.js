// controllers/headerController.js
const headerModel = require("../models/headerModel");

const MEETING_STATUSES = ["Scheduled by Client", "Confirmed", "Completed", "Rescheduled"];
const isValidId = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

// One call for the whole header (keeps us well under the rate limiter)
const getSummary = async (req, res) => {
  try {
    const [notifications, meetings, threads] = await Promise.all([
      headerModel.getNotifications(),
      headerModel.getMeetings(),
      headerModel.getThreads(),
    ]);
    res.status(200).json({ success: true, data: { notifications, meetings, threads } });
  } catch (error) {
    console.error("Get header summary error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch header data" });
  }
};

/* ------------------------- NOTIFICATIONS ------------------------- */

const markNotificationRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid notification id" });
    }
    const ok = await headerModel.markNotificationRead(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: "Notification not found" });
    res.status(200).json({ success: true, message: "Marked as read" });
  } catch (error) {
    console.error("Mark notification read error:", error);
    res.status(500).json({ success: false, message: "Failed to update notification" });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    await headerModel.markAllNotificationsRead();
    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    res.status(500).json({ success: false, message: "Failed to update notifications" });
  }
};

const deleteNotification = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid notification id" });
    }
    const ok = await headerModel.deleteNotification(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: "Notification not found" });
    res.status(200).json({ success: true, message: "Notification deleted" });
  } catch (error) {
    console.error("Delete notification error:", error);
    res.status(500).json({ success: false, message: "Failed to delete notification" });
  }
};

// DELETE /notifications            -> clears all
// DELETE /notifications?scope=read -> clears only read ones
const clearNotifications = async (req, res) => {
  try {
    await headerModel.clearNotifications(req.query.scope === "read");
    res.status(200).json({ success: true, message: "Notifications cleared" });
  } catch (error) {
    console.error("Clear notifications error:", error);
    res.status(500).json({ success: false, message: "Failed to clear notifications" });
  }
};

/* --------------------------- MEETINGS ---------------------------- */

const createMeeting = async (req, res) => {
  try {
    const { title, clientName, scheduledAt } = req.body;

    if (!title || !clientName || !scheduledAt || Number.isNaN(Date.parse(scheduledAt))) {
      return res.status(400).json({
        success: false,
        message: "Title, client name and a valid date/time are required",
      });
    }

    const meeting = await headerModel.createMeeting(req.body);

    // Real notification, created by the real event
    await headerModel.createNotification({
      title: "New Client Meeting Scheduled",
      message: `${clientName}${req.body.clientCompany ? ` (${req.body.clientCompany})` : ""} - ${title}`,
      category: "meeting",
      actionText: "View Meeting",
    });

    res.status(201).json({ success: true, data: meeting });
  } catch (error) {
    console.error("Create meeting error:", error);
    res.status(500).json({ success: false, message: "Failed to create meeting" });
  }
};

const updateMeetingStatus = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid meeting id" });
    }
    if (!MEETING_STATUSES.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const meeting = await headerModel.updateMeetingStatus(req.params.id, req.body.status);
    if (!meeting) return res.status(404).json({ success: false, message: "Meeting not found" });
    res.status(200).json({ success: true, data: meeting });
  } catch (error) {
    console.error("Update meeting status error:", error);
    res.status(500).json({ success: false, message: "Failed to update meeting" });
  }
};

/* ---------------------------- CHAT ------------------------------- */

const getMessages = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid thread id" });
    }
    const messages = await headerModel.getMessages(req.params.id);
    res.status(200).json({ success: true, data: messages });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch messages" });
  }
};

const sendMessage = async (req, res) => {
  try {
    const text = (req.body.text || "").trim();
    if (!isValidId(req.params.id) || !text) {
      return res.status(400).json({ success: false, message: "Valid thread and message text are required" });
    }
    const sender = req.body.sender === "client" ? "client" : "user";
    const message = await headerModel.createMessage(req.params.id, text, sender);
    res.status(201).json({ success: true, data: message });
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ success: false, message: "Failed to send message" });
  }
};

const ensureThread = async (req, res) => {
  try {
    const { leadId, clientName } = req.body;
    if (!leadId || !clientName) {
      return res.status(400).json({ success: false, message: "leadId and clientName are required" });
    }
    const id = await headerModel.ensureThread(req.body);
    res.status(200).json({ success: true, data: { id } });
  } catch (error) {
    console.error("Ensure thread error:", error);
    res.status(500).json({ success: false, message: "Failed to open chat" });
  }
};

const markThreadRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid thread id" });
    }
    await headerModel.markThreadRead(req.params.id);
    res.status(200).json({ success: true, message: "Thread marked as read" });
  } catch (error) {
    console.error("Mark thread read error:", error);
    res.status(500).json({ success: false, message: "Failed to update thread" });
  }
};

module.exports = {
  getSummary,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearNotifications,
  createMeeting,
  updateMeetingStatus,
  getMessages,
  sendMessage,
  ensureThread,
  markThreadRead,
};