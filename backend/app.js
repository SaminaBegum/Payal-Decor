require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const corsOptions = require("./config/cors");
const supportRoutes = require("./routes/supportRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
// Import routes
const authRoutes = require("./routes/authRoutes");
const crmRoutes = require("./routes/crmRoutes");
const estimationRoutes = require("./routes/estimationRoutes");
const bomRoutes = require("./routes/bomRoutes");
const productionRoutes = require("./routes/productionRoutes");
const leadRoutes = require("./routes/leadRoutes");
const measurementRoutes = require("./routes/measurementRoutes");
const estimateDocRoutes = require("./routes/estimateDocRoutes");
const quotationRoutes = require("./routes/quotationRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const workOrderRoutes = require("./routes/workOrderRoutes");
const purchaseRoutes = require("./routes/purchaseRoutes");
const reportsRoutes = require("./routes/reportsRoutes");
const installationRoutes = require("./routes/installationRoutes");
const projectRoutes = require("./routes/projectRoutes");
const employeeProjectRoutes = require("./routes/employeeProjectRoutes");
const dispatchRoutes = require("./routes/dispatchRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const productRoutes = require("./routes/productRoutes");
const salesOrderRoutes = require("./routes/salesOrderRoutes");
const authMiddleware = require("./middleware/authMiddleware");
const roleMiddleware = require("./middleware/roleMiddleware");
const staff = [authMiddleware, roleMiddleware("Admin", "Manager")];
const inventoryProductRoutes = require("./routes/inventoryProductRoutes"); // NEW
const managerOperationsRoutes = require("./routes/managerOperationsRoutes");
const managerTeamRoutes = require("./routes/managerTeamRoutes");
const managerProgressRoutes = require("./routes/managerProgressRoutes");

const headerRoutes = require("./routes/headerRoutes");
const app = express();

// Security HTTP headers
app.use(helmet());

// CORS configuration
app.use(cors(corsOptions));
//raising the limit for images .
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Rate limiting for authentication routes (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again after 15 minutes.",
  },
});

// Import authentication routes
const operationsRoutes = require("./routes/operationsRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const employeeProfileRoutes = require("./routes/employeeProfileRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const dailyProgressRoutes = require("./routes/dailyProgressRoutes");
const adminAttendanceRoutes = require("./routes/adminAttendanceRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const adminLeaveRoutes = require("./routes/adminLeaveRoutes");
const adminUserRoutes = require("./routes/adminUserRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const managerAttendanceRoutes = require("./routes/managerAttendanceRoutes");
const managerLeaveRoutes = require("./routes/managerLeaveRoutes");
// General rate limiter for all API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => /^\/inventory-products\/[^/]+\/image$/.test(req.path),   // NEW
  message: {
    success: false,
    message: "Too many requests from this IP, please try again after 15 minutes.",
  },
});

app.use("/api", apiLimiter);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Payal Decor API is running",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

// Authentication routes with rate limiter
app.use(
  "/api/auth",
  authLimiter,
  (req, res, next) => {
    if (process.env.NODE_ENV !== "test") {
      console.log("AUTH PREFIX REACHED:", req.method, req.originalUrl);
    }
    next();
  },
  authRoutes
);

app.use("/api/operations", operationsRoutes);
app.use("/api/manager/operations", managerOperationsRoutes);
app.use("/api/manager/team", managerTeamRoutes);
app.use("/api/manager/progress", managerProgressRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/employee-profile", employeeProfileRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/daily-progress", dailyProgressRoutes);
app.use("/api/admin/attendance", adminAttendanceRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/admin/leaves", adminLeaveRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/manager/attendance", managerAttendanceRoutes);
app.use("/api/manager/leaves", managerLeaveRoutes);

// CRM routes
app.use("/api/crm", crmRoutes);

// Estimation & BOQ routes
app.use("/api/estimation", estimationRoutes);
app.use("/api/estimations", estimationRoutes);

// Quotation routes
app.use("/api/quotations", quotationRoutes);
app.use("/quotations", quotationRoutes);

// BOM & Material Requirement routes
app.use("/api/bom", bomRoutes);

// Production routes
app.use("/api/production", productionRoutes);

// Lead Enquiries routes
app.use("/api/lead-enquiries", leadRoutes);

// Site Measurements routes
app.use("/api/site-measurements", measurementRoutes);

// Estimate Documents (PDF format print builder)
app.use("/api/estimate-docs", estimateDocRoutes);
app.use("/estimate-docs", estimateDocRoutes);

// Vendor routes
app.use("/api/vendors", vendorRoutes);
app.use("/vendors", vendorRoutes);

// Work Order routes
app.use("/api/work-orders", workOrderRoutes);

// Installation routes
app.use("/api/installations", installationRoutes);

// Project routes
app.use("/api/projects", projectRoutes);
app.use("/api/employee-projects", employeeProjectRoutes);
// Dispatch & Delivery routes
app.use("/api/dispatches", dispatchRoutes);

// Purchase Order routes
app.use("/api/purchase", purchaseRoutes);
app.use("/purchase", purchaseRoutes);
app.use("/api/purchase-orders", purchaseRoutes);

// Business Intelligence & Reports routes
app.use("/api/reports", reportsRoutes);
app.use("/reports", reportsRoutes);

// Master Products routes
app.use("/api/products", productRoutes);
app.use("/products", productRoutes);
app.use("/api/dashboard", ...staff, dashboardRoutes);
app.use("/api/header", ...staff, headerRoutes);
// Inventory Products routes
app.use("/api/inventory-products", inventoryProductRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/invoices", invoiceRoutes);
app.use("/api/sales-orders", salesOrderRoutes);
app.use("/sales-orders", salesOrderRoutes);
app.use("/api/admin/system-settings", require("./routes/systemSettingsRoutes"));
app.use("/api/admin", adminUserRoutes);
module.exports = app;
