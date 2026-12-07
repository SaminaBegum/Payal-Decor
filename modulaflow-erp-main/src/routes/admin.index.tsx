import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Download,
  Filter,
  ShieldCheck,
  Users,
  UserCheck,
  UserX,
  KeyRound,
  Pencil,
  X,
} from "lucide-react";

import { ADMIN_API as API, adminFetch } from "@/lib/adminApi";

const DEPARTMENTS = [
  "Management", "Projects", "Sales", "Purchase",
  "Production", "Inventory", "Accounts", "Installation",
];

type UserStatus = "Active" | "Inactive";
type StatusFilter = "All" | UserStatus;

type User = {
  id: number;
  name: string;
  email: string;
  mobile: string | null;
  role: string;
  department: string | null;
  status: UserStatus;
  lastLogin: string | null;
};

type Role = { id: number; name: string };

type FormState = {
  name: string; email: string; mobile: string; role: string;
  department: string; password: string; confirmPassword: string;
  status: UserStatus;
};

const emptyForm: FormState = {
  name: "", email: "", mobile: "", role: "", department: "Management",
  password: "", confirmPassword: "", status: "Active",
};

async function request(path: string, options?: RequestInit) {
  const res = await adminFetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

const formatLastLogin = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      })
    : "Never";

const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setPageError("");
      const [u, r] = await Promise.all([request("/users"), request("/roles")]);
      setUsers(u);
      setRoles(r);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) => {
      const s =
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.department ?? "").toLowerCase().includes(q);
      const st = statusFilter === "All" || u.status === statusFilter;
      return s && st;
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter((u) => u.status === "Active").length;
  const inactiveCount = users.length - activeCount;
  const adminCount = users.filter((u) => u.role === "Admin").length;

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((c) => ({ ...c, [key]: value }));

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, role: roles[0]?.name ?? "" });
    setFormError("");
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditingId(u.id);
    setForm({
      name: u.name, email: u.email, mobile: u.mobile ?? "", role: u.role,
      department: u.department ?? "Management", password: "",
      confirmPassword: "", status: u.status,
    });
    setFormError("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setFormError("Enter the full name.");
    if (!form.email.trim()) return setFormError("Enter the email address.");
    if (!/^\d{10}$/.test(form.mobile)) return setFormError("Mobile number must be 10 digits.");
    if (!form.role) return setFormError("Select a role.");
    const isEdit = editingId !== null;
    if (!isEdit && !form.password) return setFormError("Enter a password.");
    if (form.password && form.password.length < 6)
      return setFormError("Password must be at least 6 characters.");
    if (form.password !== form.confirmPassword)
      return setFormError("Passwords don't match.");

    try {
      setSaving(true);
      setFormError("");
      const body = JSON.stringify({
        name: form.name, email: form.email, mobile: form.mobile,
        role: form.role, department: form.department, status: form.status,
        password: form.password || undefined,
      });
      if (isEdit) await request(`/users/${editingId}`, { method: "PUT", body });
      else await request("/users", { method: "POST", body });
      closeModal();
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (u: User, next: UserStatus) => {
    if (next === u.status) return;
    if (!window.confirm(`Set "${u.name}" to ${next}?`)) return;
    try {
      await request(`/users/${u.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: next === "Active" }),
      });
      await loadData();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  const exportCsv = () => {
    const header = ["Name", "Email", "Mobile", "Role", "Department", "Status", "Last Login"];
    const rows = filtered.map((u) => [
      u.name, u.email, u.mobile ?? "", u.role, u.department ?? "",
      u.status, formatLastLogin(u.lastLogin),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "users.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const inputClass =
    "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-700";

  const stats = [
    {
      label: "Total Users", value: users.length, note: "All system accounts",
      icon: Users, card: "bg-background", labelColor: "text-slate-600",
      valueColor: "text-slate-900", noteColor: "text-muted-foreground",
    },
    {
      label: "Active Users", value: activeCount, note: "Can sign in",
      icon: UserCheck, card: "bg-green-50/40", labelColor: "text-green-700",
      valueColor: "text-green-900", noteColor: "text-green-600",
    },
    {
      label: "Inactive Users", value: inactiveCount, note: "Access turned off",
      icon: UserX, card: "bg-amber-50/50", labelColor: "text-amber-700",
      valueColor: "text-amber-900", noteColor: "text-amber-600",
    },
    {
      label: "Admin Accounts", value: adminCount, note: "Full access",
      icon: ShieldCheck, card: "bg-blue-50/40", labelColor: "text-blue-700",
      valueColor: "text-blue-900", noteColor: "text-blue-500",
    },
    {
      label: "Total Roles", value: roles.length, note: "Available roles",
      icon: KeyRound, card: "bg-yellow-50/60 border-yellow-300", labelColor: "text-yellow-700",
      valueColor: "text-yellow-900", noteColor: "text-yellow-600",
    },
  ];

  const pills: { key: StatusFilter; count: number }[] = [
    { key: "All", count: users.length },
    { key: "Active", count: activeCount },
    { key: "Inactive", count: inactiveCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-bold leading-tight">User Management</h1>
            <p className="text-sm text-muted-foreground">
              Create system users, assign roles and control who can sign in to the ERP.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-2 rounded-xl border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-xl border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-2 rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-900"
          >
            <Plus className="h-4 w-4" /> Create User
          </button>
        </div>
      </div>

      {pageError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {pageError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm last:sm:col-span-2 last:md:col-span-3 last:lg:col-span-1 ${s.card}`}
          >
            <div className={`flex items-center justify-between gap-2 text-sm font-medium ${s.labelColor}`}>
              <span>{s.label}</span>
              <s.icon className="h-4 w-4 shrink-0" />
            </div>
            <div className={`mt-3 text-3xl font-bold tabular ${s.valueColor}`}>{s.value}</div>
            <div className={`mt-1 text-xs ${s.noteColor}`}>{s.note}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Filter className="h-4 w-4" /> Status:
        </span>
        {pills.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setStatusFilter(p.key)}
            className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${
              statusFilter === p.key
                ? "bg-amber-800 text-white"
                : "bg-muted/60 text-foreground hover:bg-muted"
            }`}
          >
            {p.key}
            <span
              className={`rounded-full px-2 text-xs ${
                statusFilter === p.key ? "bg-white/20" : "bg-background"
              }`}
            >
              {p.count}
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border bg-background shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold">Users Directory</h2>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
              {filtered.length} of {users.length}
            </span>
          </div>

          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, role..."
              className="w-full rounded-full border bg-background py-2.5 pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-amber-700"
            />
          </div>
        </div>

        {loading ? (
          <div className="border-t px-6 py-16 text-center text-muted-foreground">
            Loading users...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-4 border-t px-6 py-16 text-center">
            <Users className="h-12 w-12 text-muted-foreground/40" />
            <p className="text-muted-foreground">No users found matching your criteria.</p>
            <button
              type="button"
              onClick={openAdd}
              className="flex items-center gap-2 rounded-full bg-amber-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-900"
            >
              <Plus className="h-4 w-4" /> Create First User
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border-t">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-sm whitespace-nowrap text-muted-foreground">
                  <th className="px-6 py-4 font-medium">User</th>
                  <th className="px-6 py-4 font-medium">Role</th>
                  <th className="px-6 py-4 font-medium">Department</th>
                  <th className="px-6 py-4 font-medium">Mobile</th>
                  <th className="px-6 py-4 font-medium">Last Login</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-900 text-xs font-semibold text-white">
                          {initials(u.name)}
                        </div>
                        <div>
                          <div className="font-semibold">{u.name}</div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">{u.department || "-"}</td>
                    <td className="px-6 py-4 font-mono text-xs">{u.mobile || "-"}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {formatLastLogin(u.lastLogin)}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={u.status}
                        onChange={(e) => handleStatusChange(u, e.target.value as UserStatus)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold outline-none ${
                          u.status === "Active"
                            ? "border-green-300 bg-green-50 text-green-700"
                            : "border-yellow-300 bg-yellow-50 text-yellow-700"
                        }`}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit"
                          className="rounded-lg p-2 text-orange-600 hover:bg-orange-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2 className="text-xl font-semibold">{editingId ? "Edit User" : "Create User"}</h2>
                <p className="text-sm text-muted-foreground">
                  {editingId
                    ? "Update details. Leave password empty to keep it."
                    : "Create a user and assign a role."}
                </p>
              </div>
              <button type="button" onClick={closeModal} className="rounded-md p-2 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 px-6 py-6 md:grid-cols-2">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 md:col-span-2">
                  {formError}
                </div>
              )}

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">Full Name *</label>
                <input value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="Enter full name" className={inputClass} />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Email Address *</label>
                <input type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} placeholder="name@company.com" className={inputClass} />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Mobile Number *</label>
                <input
                  type="tel" value={form.mobile} maxLength={10}
                  onChange={(e) => setField("mobile", e.target.value.replace(/\D/g, ""))}
                  placeholder="10 digit mobile number" className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Role *</label>
                <select value={form.role} onChange={(e) => setField("role", e.target.value)} className={inputClass}>
                  {!roles.some((r) => r.name === form.role) && form.role && (
                    <option value={form.role}>{form.role}</option>
                  )}
                  {roles.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Department *</label>
                <select value={form.department} onChange={(e) => setField("department", e.target.value)} className={inputClass}>
                  {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Password {!editingId && "*"}</label>
                <input
                  type="password" value={form.password}
                  onChange={(e) => setField("password", e.target.value)}
                  placeholder={editingId ? "Leave empty to keep current" : "Enter password"}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Confirm Password {!editingId && "*"}</label>
                <input
                  type="password" value={form.confirmPassword}
                  onChange={(e) => setField("confirmPassword", e.target.value)}
                  placeholder="Confirm password" className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Status</label>
                <select value={form.status} onChange={(e) => setField("status", e.target.value as UserStatus)} className={inputClass}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <button type="button" onClick={closeModal} className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted">
                Cancel
              </button>
              <button
                type="button" onClick={handleSave} disabled={saving}
                className="rounded-lg bg-amber-800 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId ? "Update User" : "Create User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPage;
