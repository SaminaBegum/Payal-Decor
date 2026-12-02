
const pool = require("../config/db");
const { findEmployeeByUserId } = require("./leaveModel");

const getMyNotifications = async (userId, filters = {}) => {
  const employee = await findEmployeeByUserId(userId);

  if (!employee) {
    const error = new Error("Active employee profile not found.");
    error.statusCode = 403;
    throw error;
  }

  const { filter = "all", search = "" } = filters;
  const conditions = ["employee_id = $1"];
  const values = [employee.id];

  if (filter === "unread") conditions.push("is_read = FALSE");
  if (filter === "read") conditions.push("is_read = TRUE");

  if (search.trim()) {
    values.push(`%${search.trim()}%`);
    conditions.push(
      `(title ILIKE $${values.length} OR message ILIKE $${values.length})`
    );
  }

  const result = await pool.query(
    `SELECT id, employee_id, title, message, type,
            is_read, link, created_at, read_at
     FROM public.employee_notifications
     WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC
     LIMIT 100`,
    values
  );

  return result.rows;
};

const getUnreadCount = async (userId) => {
  const employee = await findEmployeeByUserId(userId);

  if (!employee) {
    const error = new Error("Active employee profile not found.");
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `SELECT COUNT(*)::int AS unread_count
     FROM public.employee_notifications
     WHERE employee_id = $1 AND is_read = FALSE`,
    [employee.id]
  );

  return result.rows[0].unread_count;
};

const markAsRead = async (notificationId, userId) => {
  const employee = await findEmployeeByUserId(userId);

  if (!employee) {
    const error = new Error("Active employee profile not found.");
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `UPDATE public.employee_notifications
     SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND employee_id = $2
     RETURNING *`,
    [notificationId, employee.id]
  );

  if (!result.rowCount) {
    const error = new Error("Notification not found.");
    error.statusCode = 404;
    throw error;
  }

  return result.rows[0];
};

const markAllAsRead = async (userId) => {
  const employee = await findEmployeeByUserId(userId);

  if (!employee) {
    const error = new Error("Active employee profile not found.");
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `UPDATE public.employee_notifications
     SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
     WHERE employee_id = $1 AND is_read = FALSE`,
    [employee.id]
  );

  return result.rowCount;
};

const deleteNotification = async (notificationId, userId) => {
  const employee = await findEmployeeByUserId(userId);

  if (!employee) {
    const error = new Error("Active employee profile not found.");
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `DELETE FROM public.employee_notifications
     WHERE id = $1 AND employee_id = $2
     RETURNING id`,
    [notificationId, employee.id]
  );

  if (!result.rowCount) {
    const error = new Error("Notification not found.");
    error.statusCode = 404;
    throw error;
  }

  return result.rows[0];
};

const createNotification = async ({
  employeeId,
  title,
  message,
  type = "system",
  link = null,
}) => {
  const result = await pool.query(
    `INSERT INTO public.employee_notifications
       (employee_id, title, message, type, link)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [employeeId, title, message, type, link]
  );

  return result.rows[0];
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  createNotification,
};
