
const notificationModel = require("../models/notificationModel");

const getMyNotifications = async (req, res) => {
  try {
    const filter = req.query.filter || "all";
    const search = req.query.search || "";

    if (!["all", "unread", "read"].includes(filter)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification filter.",
      });
    }

    const notifications = await notificationModel.getMyNotifications(
      req.user.id,
      { filter, search }
    );

    return res.status(200).json({
      success: true,
      count: notifications.length,
      notifications,
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch notifications.",
    });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await notificationModel.getUnreadCount(req.user.id);

    return res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error("Get unread count error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch unread count.",
    });
  }
};

const markAsRead = async (req, res) => {
  try {
    const notification = await notificationModel.markAsRead(
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    console.error("Mark notification as read error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to mark notification as read.",
    });
  }
};

const markAllAsRead = async (req, res) => {
  try {
    const updatedCount = await notificationModel.markAllAsRead(req.user.id);

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      updatedCount,
    });
  } catch (error) {
    console.error("Mark all notifications as read error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to mark all notifications as read.",
    });
  }
};

const deleteNotification = async (req, res) => {
  try {
    await notificationModel.deleteNotification(
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Notification deleted successfully.",
    });
  } catch (error) {
    console.error("Delete notification error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to delete notification.",
    });
  }
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
