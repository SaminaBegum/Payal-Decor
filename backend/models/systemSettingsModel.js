const pool = require("../config/db");

const DEFAULTS = {
  companyName: "Payal Decor Pvt. Ltd.",
  address: "",
  phone: "",
  email: "info@payaldecor.in",
  timezone: "Asia/Kolkata",
  dateFormat: "DD-MM-YYYY",
  currency: "INR",
  sessionTimeout: 30,
  website: "",
  emailNotifications: true,
  inAppNotifications: true,
  weeklyReport: false,
};

const getGeneral = async () => {
  const { rows } = await pool.query(
    "SELECT value FROM system_settings WHERE key = 'general'"
  );
  return { ...DEFAULTS, ...(rows[0]?.value || {}) };
};

const saveGeneral = async (data) => {
  await pool.query(
    `INSERT INTO system_settings (key, value)
     VALUES ('general', $1::jsonb)
     ON CONFLICT (key)
     DO UPDATE SET value = system_settings.value || EXCLUDED.value`,
    [JSON.stringify(data)]
  );
  return getGeneral();
};

const COMPANY_DEFAULTS = {
  gstNumber: "",
  panNumber: "",
  cinNumber: "",
  financialYearStart: "April",
  invoicePrefix: "INV",
  quotationPrefix: "QT",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  branch: "",
};

const getCompany = async () => {
  const { rows } = await pool.query(
    "SELECT value FROM system_settings WHERE key = 'company'"
  );
  return { ...COMPANY_DEFAULTS, ...(rows[0]?.value || {}) };
};

const saveCompany = async (data) => {
  await pool.query(
    `INSERT INTO system_settings (key, value)
     VALUES ('company', $1::jsonb)
     ON CONFLICT (key)
     DO UPDATE SET value = system_settings.value || EXCLUDED.value`,
    [JSON.stringify(data)]
  );
  return getCompany();
};

const SECTIONS = {
  notifications: {
    defaults: {
      emailEnabled: true,
      inAppEnabled: true,
      whatsappEnabled: false,
      notifyNewSalesOrder: true,
      notifyWorkOrderStatus: true,
      notifyProductionComplete: true,
      notifyDispatchDelivered: true,
      notifyPaymentReceived: true,
      notifyLowStock: false,
      adminEmail: "",
      digestFrequency: "off",
    },
  },
  security: {
    defaults: {
      passwordMinLength: 8,
      requireUppercase: true,
      requireNumber: true,
      requireSpecialChar: false,
      passwordExpiryDays: 90,
      maxLoginAttempts: 5,
      lockoutMinutes: 15,
      twoFactorRequired: false,
      allowMultipleSessions: true,
    },
  },
  audit: {
    defaults: {
      enabled: true,
      retentionDays: 90,
      logLogins: true,
      logDataChanges: true,
      logExports: false,
    },
  },
  integrations: {
    defaults: {
      emailIntegrationEnabled: false,
      smtpHost: "",
      smtpPort: 587,
      smtpUser: "",
      fromEmail: "",
      whatsappNumber: "",
      upiId: "",
    },
  },
};

const getSection = async (name) => {
  const defaults = SECTIONS[name].defaults;
  const { rows } = await pool.query(
    "SELECT value FROM system_settings WHERE key = $1",
    [name]
  );
  return { ...defaults, ...(rows[0]?.value || {}) };
};

const saveSection = async (name, data) => {
  await pool.query(
    `INSERT INTO system_settings (key, value)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (key)
     DO UPDATE SET value = system_settings.value || EXCLUDED.value`,
    [name, JSON.stringify(data)]
  );
  return getSection(name);
};

const logChange = async (action, details, actor) => {
  try {
    const cfg = await getSection("audit");
    if (!cfg.enabled || !cfg.logDataChanges) return;
    await pool.query(
      "INSERT INTO audit_logs (action, details, actor) VALUES ($1, $2, $3)",
      [action, details, actor]
    );
    await pool.query(
      "DELETE FROM audit_logs WHERE created_at < NOW() - make_interval(days => $1::int)",
      [Math.max(1, Math.round(Number(cfg.retentionDays)) || 90)]
    );
  } catch (err) {
    console.warn("Audit log skipped:", err.message);
  }
};

const listAuditLogs = async (limit = 100) => {
  const { rows } = await pool.query(
    "SELECT id, action, details, actor, created_at FROM audit_logs ORDER BY created_at DESC LIMIT $1",
    [limit]
  );
  return rows;
};

module.exports = {
  getGeneral, saveGeneral, getCompany, saveCompany,
  SECTIONS, getSection, saveSection, logChange, listAuditLogs,
};




