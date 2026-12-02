const {
  getAllWorkOrders,
  createWorkOrder,
  updateWorkOrder,
  deleteWorkOrder,
} = require("../models/workOrderModel");
const notify = require("../utils/notify");

const validate = (b) => {
  if (!b.workOrderNo || !String(b.workOrderNo).trim()) return "Work order number is required";
  if (!b.startDate) return "Start date is required";
  if (!b.customerName || !String(b.customerName).trim()) return "Customer name is required";
  if (!b.projectName || !String(b.projectName).trim()) return "Project name is required";
  return null;
};

const handleError = (res, error, fallback) => {
  console.error(fallback, error);
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "This work order number already exists",
    });
  }
  return res.status(500).json({ success: false, message: fallback });
};

const listWorkOrders = async (req, res) => {
  try {
    const data = await getAllWorkOrders();
    res.status(200).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to load work orders");
  }
};

const addWorkOrder = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ success: false, message: problem });
    const data = await createWorkOrder(req.body);
    await notify({
      title: "New Work Order Created",
      message: `${req.body.workOrderNo} created for ${req.body.customerName} (${req.body.projectName}).`,
      category: "production",
      actionText: "View Work Orders",
      actionUrl: "/work-orders",
    });
    res.status(201).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to save work order");
  }
};

const editWorkOrder = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ success: false, message: problem });
    const id = Number(req.params.id);
    const before = (await getAllWorkOrders()).find((w) => Number(w.id) === id);
    const data = await updateWorkOrder(id, req.body);
    if (!data) {
      return res.status(404).json({ success: false, message: "Work order not found" });
    }

    const isDone = (w) => /complete/i.test(String(w?.status || ""));
    if (isDone(data) && !isDone(before)) {
      await notify({
        title: "Work Order Completed",
        message: `${data.workOrderNo || req.body.workOrderNo} for ${req.body.customerName} (${req.body.projectName}) is completed.`,
        category: "production",
        actionText: "View Work Orders",
        actionUrl: "/work-orders",
      });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to update work order");
  }
};

const removeWorkOrder = async (req, res) => {
  try {
    const deleted = await deleteWorkOrder(Number(req.params.id));
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Work order not found" });
    }
    res.status(200).json({ success: true, message: "Work order deleted" });
  } catch (error) {
    handleError(res, error, "Failed to delete work order");
  }
};

module.exports = { listWorkOrders, addWorkOrder, editWorkOrder, removeWorkOrder };