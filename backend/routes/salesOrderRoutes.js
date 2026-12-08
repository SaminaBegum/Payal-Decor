const express = require("express");
const router = express.Router();

const {
  listSalesOrders,
  addSalesOrder,
  editSalesOrder,
  removeSalesOrder,
} = require("../controllers/salesOrderController");

router.get("/", listSalesOrders);
router.post("/", addSalesOrder);
router.put("/:id", editSalesOrder);
router.delete("/:id", removeSalesOrder);

module.exports = router;
