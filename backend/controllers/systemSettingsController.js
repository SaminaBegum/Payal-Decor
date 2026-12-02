const model = require("../models/systemSettingsModel");

const actorOf = (req) =>
  (req.user && (req.user.email || req.user.name || String(req.user.id || ""))) || "Unknown";

const ALLOWED = [
  "companyName", "address", "phone", "email",
  "timezone", "dateFormat", "currency", "sessionTimeout", "website", "emailNotifications", "inAppNotifications", "weeklyReport",
];

exports.getSettings = async (req, res) => {
  try {
    res.json(await model.getGeneral());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load settings" });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const clean = {};
    for (const k of ALLOWED) {
      if (req.body[k] !== undefined) clean[k] = req.body[k];
    }
    if (clean.sessionTimeout !== undefined) {
      clean.sessionTimeout = Number(clean.sessionTimeout) || 30;
    }
    const saved = await model.saveGeneral(clean);
    await model.logChange("Settings updated", "general settings were changed", actorOf(req));
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save settings" });
  }
};

const COMPANY_ALLOWED = [
  "gstNumber", "panNumber", "cinNumber",
  "financialYearStart", "invoicePrefix", "quotationPrefix",
  "bankName", "accountNumber", "ifscCode", "branch",
];

exports.getCompany = async (req, res) => {
  try {
    res.json(await model.getCompany());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load company settings" });
  }
};

exports.updateCompany = async (req, res) => {
  try {
    const clean = {};
    for (const k of COMPANY_ALLOWED) {
      if (req.body[k] !== undefined) clean[k] = req.body[k];
    }
    const saved = await model.saveCompany(clean);
    await model.logChange("Settings updated", "company settings were changed", actorOf(req));
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save company settings" });
  }
};

const coerceSection = (defaults, body) => {
  const clean = {};
  for (const [k, def] of Object.entries(defaults)) {
    if (body[k] === undefined) continue;
    if (typeof def === "number") {
      clean[k] = Number.isFinite(Number(body[k])) ? Number(body[k]) : def;
    } else if (typeof def === "boolean") {
      clean[k] = body[k] === true || body[k] === "true";
    } else {
      clean[k] = String(body[k]);
    }
  }
  return clean;
};

exports.getSection = (name) => async (req, res) => {
  try {
    res.json(await model.getSection(name));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load " + name + " settings" });
  }
};

exports.updateSection = (name) => async (req, res) => {
  try {
    const clean = coerceSection(model.SECTIONS[name].defaults, req.body || {});
    if (
      name === "audit" &&
      clean.retentionDays !== undefined &&
      (!Number.isInteger(clean.retentionDays) || clean.retentionDays < 1)
    ) {
      return res.status(400).json({ message: "Retention days must be a whole number, minimum 1." });
    }
    const saved = await model.saveSection(name, clean);
    await model.logChange("Settings updated", name + " settings were changed", actorOf(req));
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save " + name + " settings" });
  }
};

exports.getAuditLogs = async (req, res) => {
  try {
    res.json(await model.listAuditLogs(100));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load audit logs" });
  }
};
