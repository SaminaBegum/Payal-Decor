const headerModel = require("../models/headerModel");

// Never lets a notification problem break the real action
const notify = async (payload) => {
  try {
    await headerModel.createNotification(payload);
  } catch (err) {
    console.error("Notification failed:", err.message);
  }
};

module.exports = notify;