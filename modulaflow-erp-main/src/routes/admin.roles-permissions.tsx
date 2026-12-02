import { useEffect, useState } from "react";

import { ADMIN_API as API, adminFetch } from "@/lib/adminApi";

type Role = {
  id: number;
  name: string;
  description: string;
  status: "Active" | "Inactive";
  users: number;
};

type Permission = {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
};

type ModulePermissions = Record<string, Permission>;

const modules = [
  "CRM", "Projects", "Estimation & BOQ", "Quotations", "Sales Orders",
  "Work Orders", "Production", "Inventory", "Purchase", "Vendors",
  "Dispatch & Delivery", "Installation", "Invoicing", "Payments",
  "Accounts", "Reports",
];

const permissionTypes = ["view", "create", "edit", "delete", "approve"] as const;
type PermissionType = (typeof permissionTypes)[number];

const buildPermissions = (
  saved: Partial<ModulePermissions>,
  allTrue = false
): ModulePermissions =>
  Object.fromEntries(
    modules.map((m) => [
      m,
      allTrue
        ? { view: true, create: true, edit: true, delete: true, approve: true }
        : saved[m] ?? {
            view: false, create: false, edit: false, delete: false, approve: false,
          },
    ])
  );

async function request(path: string, options?: RequestInit) {
  const res = await adminFetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

function RolesPermissionsPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [permissions, setPermissions] = useState<ModulePermissions>(buildPermissions({}));
  const [searchRole, setSearchRole] = useState("");
  const [copyRoleId, setCopyRoleId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const [showAddRole, setShowAddRole] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [roleStatus, setRoleStatus] = useState<"Active" | "Inactive">("Active");

  const selectedRole = roles.find((r) => r.id === selectedId);
  const isAdmin = selectedRole?.name === "Admin";

  const loadRoles = async (selectId?: number) => {
    try {
      setError("");
      const data: Role[] = await request("/roles/full");
      setRoles(data);
      setSelectedId((current) => selectId ?? current ?? data[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load roles.");
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  useEffect(() => {
    if (!selectedRole) return;
    if (selectedRole.name === "Admin") {
      setPermissions(buildPermissions({}, true));
      return;
    }
    request(`/roles/${selectedRole.id}/permissions`)
      .then((saved) => setPermissions(buildPermissions(saved)))
      .catch((err) => setError(err.message));
  }, [selectedId, roles.length]);

  const filteredRoles = roles.filter((r) =>
    r.name.toLowerCase().includes(searchRole.toLowerCase())
  );

  const togglePermission = (module: string, type: PermissionType) => {
    if (isAdmin) return;
    setPermissions((current) => ({
      ...current,
      [module]: { ...current[module], [type]: !current[module][type] },
    }));
  };

  const handleSave = async () => {
    if (!selectedRole) return;
    try {
      setSaving(true);
      setError("");
      await request(`/roles/${selectedRole.id}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissions }),
      });
      setMessage(`Permissions for "${selectedRole.name}" saved successfully.`);
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (isAdmin) return;
    if (!window.confirm("Clear all permissions for this role? (Click Save to apply)")) return;
    setPermissions(buildPermissions({}));
  };

  const handleCopy = async () => {
    if (!copyRoleId || isAdmin) return;
    try {
      const source = roles.find((r) => r.id === Number(copyRoleId));
      const saved =
        source?.name === "Admin"
          ? buildPermissions({}, true)
          : buildPermissions(await request(`/roles/${copyRoleId}/permissions`));
      setPermissions(saved);
      setCopyRoleId("");
      setMessage(`Copied from ${source?.name}. Click Save to apply.`);
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to copy.");
    }
  };

  const resetAddForm = () => {
    setShowAddRole(false);
    setNewRole("");
    setRoleDescription("");
    setRoleStatus("Active");
  };

  const handleAddRole = async () => {
    if (!newRole.trim()) return setError("Please enter role name.");
    try {
      setError("");
      const created: Role = await request("/roles", {
        method: "POST",
        body: JSON.stringify({
          name: newRole,
          description: roleDescription,
          status: roleStatus,
        }),
      });
      resetAddForm();
      await loadRoles(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add role.");
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (!window.confirm(`Delete "${role.name}" role?`)) return;
    try {
      setError("");
      await request(`/roles/${role.id}`, { method: "DELETE" });
      setSelectedId(null);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete role.");
    }
  };

  const inputClass =
    "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3 text-sm text-muted-foreground">
            Admin &nbsp;â€º&nbsp; Roles & Permissions
          </div>
          <h1 className="text-2xl font-semibold">Roles & Permissions</h1>
          <p className="mt-1 text-muted-foreground">
            Manage roles and configure module-wise permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddRole(true)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          + Add Role
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="rounded-lg border bg-background">
          <div className="border-b p-4">
            <input
              value={searchRole}
              onChange={(e) => setSearchRole(e.target.value)}
              placeholder="Search roles..."
              className={inputClass}
            />
          </div>

          {filteredRoles.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No roles found.
            </div>
          ) : (
            filteredRoles.map((role) => (
              <div
                key={role.id}
                className={`group flex items-center border-b last:border-0 ${
                  selectedId === role.id ? "bg-muted" : "hover:bg-muted/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(role.id)}
                  className="flex flex-1 items-center justify-between px-4 py-3 text-left text-sm"
                >
                  <div className="flex flex-col">
                    <span className={selectedId === role.id ? "font-medium" : ""}>
                      {role.name}
                    </span>
                    <span className="mt-1 text-xs text-muted-foreground">
                      {role.status}
                    </span>
                  </div>
                  <span className="text-muted-foreground">{role.users}</span>
                </button>

                {role.name !== "Admin" && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRole(role)}
                    className="mr-3 hidden text-xs text-red-500 group-hover:block"
                  >
                    Delete
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="rounded-lg border bg-background">
          <div className="flex flex-col gap-4 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold">{selectedRole?.name ?? "-"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isAdmin
                  ? "Admin always has full access and cannot be changed."
                  : selectedRole?.description}
              </p>
            </div>

            {!isAdmin && (
              <div className="flex items-center gap-2">
                <select
                  value={copyRoleId}
                  onChange={(e) => setCopyRoleId(e.target.value)}
                  className="rounded-md border bg-background px-3 py-2 text-sm"
                >
                  <option value="">Copy from Role</option>
                  {roles
                    .filter((r) => r.id !== selectedId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded-md border px-3 py-2 text-sm hover:bg-muted"
                >
                  Copy
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b">
                  <th className="px-4 py-3 text-left">Module</th>
                  {permissionTypes.map((p) => (
                    <th key={p} className="px-4 py-3 text-center capitalize">
                      {p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modules.map((module) => (
                  <tr key={module} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{module}</td>
                    {permissionTypes.map((p) => (
                      <td key={p} className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={permissions[module]?.[p] ?? false}
                          disabled={isAdmin}
                          onChange={() => togglePermission(module, p)}
                          className="h-4 w-4 cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!isAdmin && (
            <div className="flex justify-end gap-3 border-t p-4">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Permissions"}
              </button>
            </div>
          )}
        </div>
      </div>

      {showAddRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border bg-background p-6 shadow-xl">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold">Add New Role</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create a new role. Set its permissions after saving.
                </p>
              </div>
              <button
                type="button"
                onClick={resetAddForm}
                className="text-2xl leading-none text-muted-foreground hover:text-foreground"
              >
                Ã—
              </button>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Role Name <span className="text-red-500">*</span>
                </label>
                <input
                  autoFocus
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddRole()}
                  placeholder="e.g. HR Manager"
                  className={inputClass}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <textarea
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                  placeholder="Enter role description..."
                  rows={4}
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Status</label>
                <select
                  value={roleStatus}
                  onChange={(e) =>
                    setRoleStatus(e.target.value as "Active" | "Inactive")
                  }
                  className={inputClass}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={resetAddForm}
                className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddRole}
                className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Save Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RolesPermissionsPage;
