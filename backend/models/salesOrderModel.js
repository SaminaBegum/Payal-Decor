const { randomUUID } = require("crypto");
const pool = require("../config/db");

const COLUMNS = `
  id,
  "orderNo" AS "salesOrderNo",
  "orderNo" AS "orderNo",
  "customerId" AS "customerId",
  "quotationId" AS "quotationId",
  "customerName" AS "customerName",
  "projectName" AS "projectName",
  to_char("orderDate", 'YYYY-MM-DD') AS "orderDate",
  to_char("deliveryDate", 'YYYY-MM-DD') AS "deliveryDate",
  status,
  progress,
  "totalAmount"::float8 AS "totalAmount",
  notes,
  items,
  "createdAt" AS "createdAt"
`;

const toValues = (p) => [
  String(p.salesOrderNo || p.orderNo || `SO-${Date.now().toString().slice(-8)}`).trim(),
  p.customerId != null && p.customerId !== "" ? String(p.customerId) : null,
  p.quotationId != null && p.quotationId !== "" ? String(p.quotationId) : null,
  String(p.customerName || "").trim(),
  String(p.projectName || "").trim(),
  p.orderDate || new Date().toISOString().slice(0, 10),
  p.deliveryDate || null,
  p.status || "Draft",
  Number.isFinite(Number(p.progress)) ? Number(p.progress) : 10,
  Number(p.totalAmount) || 0,
  p.notes || null,
  JSON.stringify(Array.isArray(p.items) ? p.items : []),
];

const getAllSalesOrders = async () => {
  const result = await pool.query(
    `SELECT ${COLUMNS} FROM public.sales_orders ORDER BY "createdAt" DESC, id DESC`
  );
  return result.rows;
};

const createSalesOrder = async (p) => {
  const id = p.id ? String(p.id) : randomUUID();
  const result = await pool.query(
    `INSERT INTO public.sales_orders (
      id, "orderNo", "customerId", "quotationId", "customerName", "projectName",
      "orderDate", "deliveryDate", status, progress, "totalAmount", notes, items,
      "createdAt", "updatedAt"
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7::timestamp,$8::timestamp,$9,$10,$11,$12,$13::jsonb,NOW(),NOW())
    RETURNING ${COLUMNS}`,
    [id, ...toValues(p)]
  );
  return result.rows[0];
};

const updateSalesOrder = async (id, p) => {
  const result = await pool.query(
    `UPDATE public.sales_orders SET
      "orderNo"=$1, "customerId"=$2, "quotationId"=$3, "customerName"=$4, "projectName"=$5,
      "orderDate"=$6::timestamp, "deliveryDate"=$7::timestamp, status=$8, progress=$9,
      "totalAmount"=$10, notes=$11, items=$12::jsonb, "updatedAt"=NOW()
     WHERE id=$13
     RETURNING ${COLUMNS}`,
    [...toValues(p), String(id)]
  );
  return result.rows[0] || null;
};

const deleteSalesOrder = async (id) => {
  const result = await pool.query(
    `DELETE FROM public.sales_orders WHERE id = $1 RETURNING id`,
    [String(id)]
  );
  return result.rows[0] || null;
};

module.exports = {
  getAllSalesOrders,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
};
