import { useEffect, useState } from "react";

import { ADMIN_API, adminFetch } from "@/lib/adminApi";
const API = ADMIN_API + "/system-settings";

type Settings = {
  companyName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  timezone: string;
  dateFormat: string;
  currency: string;
  sessionTimeout: number | string;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  weeklyReport: boolean;
};

const emptySettings: Settings = {
  companyName: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  timezone: "Asia/Kolkata",
  dateFormat: "DD-MM-YYYY",
  currency: "INR",
  sessionTimeout: 30,
  emailNotifications: true,
  inAppNotifications: true,
  weeklyReport: false,
};

function SystemSettingsPage() {
  const [activeTab, setActiveTab] = useState("General");

  const tabs = [
    "General",
    "Company",
    "Notifications",
    "Security",
    "Audit",
    "Integrations",
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 text-sm text-muted-foreground">
          Admin &nbsp;&rsaquo;&nbsp; System Settings
        </div>

        <h1 className="text-2xl font-semibold">
          System Settings
        </h1>

        <p className="text-muted-foreground">
          Manage application settings and configurations.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <div className="flex gap-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`border-b-2 px-1 pb-3 text-sm font-medium ${
                activeTab === tab
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "General" && (
        <GeneralSettings />
      )}

      {activeTab === "Company" && (
        <CompanySettings />
      )}

      {activeTab === "Notifications" && (
        <SettingsSection path="notifications" sections={notificationSections} />
      )}

      {activeTab === "Security" && (
        <SettingsSection path="security" sections={securitySections} />
      )}

      {activeTab === "Audit" && (
        <AuditSettings />
      )}

      {activeTab === "Integrations" && (
        <SettingsSection path="integrations" sections={integrationSections} note="Passwords and API keys are not stored here. Keep them in the backend .env file." />
      )}
    </div>
  );
}

function GeneralSettings() {
  const [form, setForm] = useState<Settings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    adminFetch(API)
      .then((r) => {
        if (!r.ok) throw new Error(`Request failed (${r.status})`);
        return r.json();
      })
      .then((d) => setForm({ ...emptySettings, ...d }))
      .catch((e) => {
        setIsError(true);
        setMsg(e.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const setText =
    (key: keyof Settings) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const setFlag = (key: keyof Settings) => (value: boolean) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    setMsg("");
    setIsError(false);
    try {
      const r = await adminFetch(API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error(`Request failed (${r.status})`);
      setForm({ ...emptySettings, ...(await r.json()) });
      setMsg("Settings saved successfully");
    } catch (e) {
      setIsError(true);
      setMsg(e instanceof Error ? e.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Company Profile */}
        <div className="rounded-lg border p-5">
          <h2 className="font-semibold">
            Company Profile
          </h2>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="text-sm font-medium">
                Company Name
              </span>

              <input
                value={form.companyName}
                onChange={setText("companyName")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Address
              </span>

              <textarea
                value={form.address}
                onChange={setText("address")}
                rows={3}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Phone
              </span>

              <input
                value={form.phone}
                onChange={setText("phone")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Email
              </span>

              <input
                type="email"
                value={form.email}
                onChange={setText("email")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Website
              </span>

              <input
                value={form.website}
                onChange={setText("website")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>

        {/* Application Settings */}
        <div className="rounded-lg border p-5">
          <h2 className="font-semibold">
            Application Settings
          </h2>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="text-sm font-medium">
                Timezone
              </span>

              <select
                value={form.timezone}
                onChange={setText("timezone")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="Asia/Kolkata">
                  (GMT+05:30) India Standard Time
                </option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Date Format
              </span>

              <select
                value={form.dateFormat}
                onChange={setText("dateFormat")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                <option value="MM-DD-YYYY">MM-DD-YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Currency
              </span>

              <select
                value={form.currency}
                onChange={setText("currency")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="INR">INR - Indian Rupee (&#8377;)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium">
                Session Timeout
              </span>

              <select
                value={String(form.sessionTimeout)}
                onChange={setText("sessionTimeout")}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="30">30 minutes</option>
                <option value="60">60 minutes</option>
                <option value="120">120 minutes</option>
              </select>
            </label>

            <div className="pt-3">
              <h3 className="font-medium">
                Notifications
              </h3>

              <SettingToggle
                title="Email notifications"
                description="Send email notifications for important events."
                enabled={form.emailNotifications}
                onChange={setFlag("emailNotifications")}
              />

              <SettingToggle
                title="In-app notifications"
                description="Show in-app notifications."
                enabled={form.inAppNotifications}
                onChange={setFlag("inAppNotifications")}
              />

              <SettingToggle
                title="Weekly system report"
                description="Send weekly summary to admin."
                enabled={form.weeklyReport}
                onChange={setFlag("weeklyReport")}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>

        {msg && (
          <span
            className={`text-sm ${
              isError ? "text-red-600" : "text-green-600"
            }`}
          >
            {msg}
          </span>
        )}
      </div>
    </div>
  );
}

function SettingToggle({
  title,
  description,
  enabled,
  onChange,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between border-b py-4 last:border-0">
      <div>
        <p className="text-sm font-medium">
          {title}
        </p>

        <p className="text-xs text-muted-foreground">
          {description}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onChange(!enabled)}
        className={`relative h-6 w-11 rounded-full ${
          enabled ? "bg-green-500" : "bg-gray-300"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white ${
            enabled ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

type CompanyData = {
  gstNumber: string;
  panNumber: string;
  cinNumber: string;
  financialYearStart: string;
  invoicePrefix: string;
  quotationPrefix: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
};

const emptyCompany: CompanyData = {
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

const companySections: {
  title: string;
  fields: { key: keyof CompanyData; label: string }[];
}[] = [
  {
    title: "Tax & Registration",
    fields: [
      { key: "gstNumber", label: "GST Number" },
      { key: "panNumber", label: "PAN Number" },
      { key: "cinNumber", label: "CIN Number" },
    ],
  },
  {
    title: "Document Numbering",
    fields: [
      { key: "financialYearStart", label: "Financial Year Start" },
      { key: "invoicePrefix", label: "Invoice Prefix" },
      { key: "quotationPrefix", label: "Quotation Prefix" },
    ],
  },
  {
    title: "Bank Details",
    fields: [
      { key: "bankName", label: "Bank Name" },
      { key: "accountNumber", label: "Account Number" },
      { key: "ifscCode", label: "IFSC Code" },
      { key: "branch", label: "Branch" },
    ],
  },
];

function CompanySettings() {
  const url = API + "/company";
  const [form, setForm] = useState<CompanyData>(emptyCompany);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    adminFetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Request failed (${r.status})`);
        return r.json();
      })
      .then((d) => setForm({ ...emptyCompany, ...d }))
      .catch((e) => {
        setIsError(true);
        setMsg(e.message);
      })
      .finally(() => setLoading(false));
  }, [url]);

  const setValue = (key: keyof CompanyData, value: string) => {
    setMsg("");
    setForm((f) => ({ ...f, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    setMsg("");
    setIsError(false);
    try {
      const r = await adminFetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error(`Request failed (${r.status})`);
      setForm({ ...emptyCompany, ...(await r.json()) });
      setMsg("Company settings saved successfully");
    } catch (e) {
      setIsError(true);
      setMsg(e instanceof Error ? e.message : "Failed to save company settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {companySections.map((section) => (
          <div key={section.title} className="rounded-lg border p-5">
            <h2 className="font-semibold">{section.title}</h2>

            <div className="mt-5 space-y-4">
              {section.fields.map((field) => (
                <label key={field.key} className="block">
                  <span className="text-sm font-medium">{field.label}</span>

                  {field.key === "financialYearStart" ? (
                    <select
                      value={form.financialYearStart}
                      onChange={(e) =>
                        setValue("financialYearStart", e.target.value)
                      }
                      className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                    >
                      <option value="April">April (Apr - Mar)</option>
                      <option value="January">January (Jan - Dec)</option>
                    </select>
                  ) : (
                    <input
                      value={form[field.key]}
                      onChange={(e) => setValue(field.key, e.target.value)}
                      className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                    />
                  )}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>

        {msg && (
          <span
            className={`text-sm ${
              isError ? "text-red-600" : "text-green-600"
            }`}
          >
            {msg}
          </span>
        )}
      </div>
    </div>
  );
}

type FieldDef = {
  key: string;
  label: string;
  type: "text" | "number" | "toggle" | "select";
  description?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
};

type SectionDef = { title: string; fields: FieldDef[] };

type FormValue = string | number | boolean;

const notificationSections: SectionDef[] = [
  {
    title: "Channels",
    fields: [
      { key: "emailEnabled", label: "Email alerts", type: "toggle", description: "Send alerts by email." },
      { key: "inAppEnabled", label: "In-app alerts", type: "toggle", description: "Show alerts inside the ERP." },
      { key: "whatsappEnabled", label: "WhatsApp alerts", type: "toggle", description: "Needs a WhatsApp number in Integrations." },
    ],
  },
  {
    title: "Alert me when",
    fields: [
      { key: "notifyNewSalesOrder", label: "New sales order", type: "toggle", description: "A sales order is created." },
      { key: "notifyWorkOrderStatus", label: "Work order status changes", type: "toggle", description: "Draft, approved, in production or completed." },
      { key: "notifyProductionComplete", label: "Production completed", type: "toggle", description: "A production job is finished." },
      { key: "notifyDispatchDelivered", label: "Dispatch delivered", type: "toggle", description: "A dispatch is marked delivered." },
      { key: "notifyPaymentReceived", label: "Payment received", type: "toggle", description: "A payment is recorded." },
      { key: "notifyLowStock", label: "Low stock", type: "toggle", description: "An inventory item runs low." },
    ],
  },
  {
    title: "Delivery",
    fields: [
      { key: "adminEmail", label: "Admin email for alerts", type: "text" },
      {
        key: "digestFrequency",
        label: "Summary digest",
        type: "select",
        options: [
          { value: "off", label: "Off" },
          { value: "daily", label: "Daily" },
          { value: "weekly", label: "Weekly" },
        ],
      },
    ],
  },
];

const securitySections: SectionDef[] = [
  {
    title: "Password Policy",
    fields: [
      { key: "passwordMinLength", label: "Minimum length", type: "number" },
      { key: "requireUppercase", label: "Require uppercase letter", type: "toggle", description: "At least one capital letter." },
      { key: "requireNumber", label: "Require number", type: "toggle", description: "At least one digit." },
      { key: "requireSpecialChar", label: "Require special character", type: "toggle", description: "At least one symbol." },
      { key: "passwordExpiryDays", label: "Password expiry (days)", type: "number", description: "0 means never expires." },
    ],
  },
  {
    title: "Login Protection",
    fields: [
      { key: "maxLoginAttempts", label: "Max failed login attempts", type: "number" },
      { key: "lockoutMinutes", label: "Lockout duration (minutes)", type: "number" },
      { key: "twoFactorRequired", label: "Require two-factor login", type: "toggle", description: "Ask for a second verification step." },
      { key: "allowMultipleSessions", label: "Allow multiple sessions", type: "toggle", description: "Same user logged in on more than one device." },
    ],
  },
];

const auditSections: SectionDef[] = [
  {
    title: "Audit Log Settings",
    fields: [
      { key: "enabled", label: "Enable audit log", type: "toggle", description: "Record important actions." },
      { key: "retentionDays", label: "Keep logs for (days)", type: "number" },
      { key: "logLogins", label: "Log logins", type: "toggle", description: "Record sign-in and sign-out events." },
      { key: "logDataChanges", label: "Log data changes", type: "toggle", description: "Record create, update and delete actions." },
      { key: "logExports", label: "Log exports", type: "toggle", description: "Record data and PDF downloads." },
    ],
  },
];

const integrationSections: SectionDef[] = [
  {
    title: "Email (SMTP)",
    fields: [
      { key: "emailIntegrationEnabled", label: "Enable email integration", type: "toggle", description: "Send ERP emails from the company address." },
      { key: "smtpHost", label: "SMTP server", type: "text", placeholder: "SMTP server address" },
      { key: "smtpPort", label: "SMTP port", type: "number" },
      { key: "smtpUser", label: "SMTP username", type: "text" },
      { key: "fromEmail", label: "From email", type: "text" },
    ],
  },
  {
    title: "Messaging & Payments",
    fields: [
      { key: "whatsappNumber", label: "WhatsApp business number", type: "text" },
      { key: "upiId", label: "UPI ID", type: "text", description: "Shown on invoices for payment." },
    ],
  },
];

function SettingsSection({
  path,
  sections,
  note,
  onSaved,
  children,
}: {
  path: string;
  sections: SectionDef[];
  note?: string;
  onSaved?: () => void;
  children?: React.ReactNode;
}) {
  const url = API + "/" + path;
  const [form, setForm] = useState<Record<string, FormValue>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    adminFetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Request failed (${r.status})`);
        return r.json();
      })
      .then((d) => setForm(d))
      .catch((e) => {
        setIsError(true);
        setMsg(e.message);
      })
      .finally(() => setLoading(false));
  }, [url]);

  const setValue = (key: string, value: FormValue) => {
    setMsg("");
    setForm((f) => ({ ...f, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    setMsg("");
    setIsError(false);
    try {
      const r = await adminFetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error(`Request failed (${r.status})`);
      setForm(await r.json());
      setMsg("Settings saved successfully");
      if (onSaved) onSaved();
    } catch (e) {
      setIsError(true);
      setMsg(e instanceof Error ? e.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      {note && (
        <p className="rounded-md border px-4 py-3 text-sm text-muted-foreground">
          {note}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="rounded-lg border p-5">
            <h2 className="font-semibold">{section.title}</h2>

            <div className="mt-5 space-y-4">
              {section.fields.map((field) => {
                const value = form[field.key];

                if (field.type === "toggle") {
                  return (
                    <SettingToggle
                      key={field.key}
                      title={field.label}
                      description={field.description ?? ""}
                      enabled={Boolean(value)}
                      onChange={(v) => setValue(field.key, v)}
                    />
                  );
                }

                return (
                  <label key={field.key} className="block">
                    <span className="text-sm font-medium">{field.label}</span>

                    {field.type === "select" ? (
                      <select
                        value={String(value ?? "")}
                        onChange={(e) => setValue(field.key, e.target.value)}
                        className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                      >
                        {field.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === "number" ? "number" : "text"}
                        value={String(value ?? "")}
                        placeholder={field.placeholder}
                        onChange={(e) =>
                          setValue(
                            field.key,
                            field.type === "number"
                              ? Number(e.target.value)
                              : e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                      />
                    )}

                    {field.description && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {field.description}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>

        {msg && (
          <span
            className={`text-sm ${
              isError ? "text-red-600" : "text-green-600"
            }`}
          >
            {msg}
          </span>
        )}
      </div>

      {children}
    </div>
  );
}

type AuditLog = {
  id: number;
  action: string;
  details: string | null;
  actor: string | null;
  created_at: string;
};

function AuditLogTable({ refreshKey }: { refreshKey: number }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError("");
    adminFetch(API + "/audit-logs")
      .then((r) => {
        if (!r.ok) throw new Error(`Request failed (${r.status})`);
        return r.json();
      })
      .then((d) => setLogs(d))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [refreshKey, tick]);

  return (
    <div className="rounded-lg border p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Recent Audit Log</h2>

        <button
          type="button"
          onClick={() => setTick((t) => t + 1)}
          className="rounded-md border px-3 py-1.5 text-sm"
        >
          Refresh
        </button>
      </div>

      {loading && (
        <p className="mt-4 text-sm text-muted-foreground">Loading...</p>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {!loading && !error && logs.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          No audit records yet.
        </p>
      )}

      {logs.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Date &amp; Time</th>
                <th className="py-2 pr-4 font-medium">Action</th>
                <th className="py-2 pr-4 font-medium">Details</th>
                <th className="py-2 font-medium">By</th>
              </tr>
            </thead>

            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b last:border-0">
                  <td className="py-2 pr-4 whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-4">{l.action}</td>
                  <td className="py-2 pr-4">{l.details ?? ""}</td>
                  <td className="py-2">{l.actor ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AuditSettings() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="space-y-6">
      <SettingsSection
        path="audit"
        sections={auditSections}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />

      <AuditLogTable refreshKey={refreshKey} />
    </div>
  );
}

export default SystemSettingsPage;



