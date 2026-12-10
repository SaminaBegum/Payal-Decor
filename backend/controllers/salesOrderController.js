const {
  getAllSalesOrders,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
} = require("../models/salesOrderModel");

const validate = (b) => {
  if (!b.customerName || !String(b.customerName).trim()) {
    return "Customer name is required";
  }
  if (!b.projectName || !String(b.projectName).trim()) {
    return "Project name is required";
  }
  if (!b.orderDate) {
    return "Sales order date is required";
  }
  return null;
};

const handleError = (res, error, fallback) => {
  console.error(fallback, error);
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "This sales order number already exists",
    });
  }
  return res.status(500).json({ success: false, message: fallback });
};

const listSalesOrders = async (req, res) => {
  try {
    const data = await getAllSalesOrders();
    res.status(200).json({ success: true, data, salesOrders: data });
  } catch (error) {
    handleError(res, error, "Failed to load sales orders");
  }
};

const addSalesOrder = async (req, res) => {
  try {
    const problem = validate(req.body || {});
    if (problem) {
      return res.status(400).json({ success: false, message: problem });
    }

    const data = await createSalesOrder(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to save sales order");
  }
};

const editSalesOrder = async (req, res) => {
  try {
    const problem = validate(req.body || {});
    if (problem) {
      return res.status(400).json({ success: false, message: problem });
    }

    const data = await updateSalesOrder(req.params.id, req.body);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: "Sales order not found" });
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to update sales order");
  }
};

const removeSalesOrder = async (req, res) => {
  try {
    const deleted = await deleteSalesOrder(req.params.id);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Sales order not found" });
    }
    res.status(200).json({ success: true, message: "Sales order deleted" });
  } catch (error) {
    handleError(res, error, "Failed to delete sales order");
  }
};

module.exports = {
  listSalesOrders,
  addSalesOrder,
  editSalesOrder,
  removeSalesOrder,
};
