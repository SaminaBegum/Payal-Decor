import { NavLink, Outlet } from "react-router-dom";
import { AppShell } from "@/components/erp/AppShell";

const tabs = [
  { to: "/admin", label: "Users", end: true },
  { to: "/admin/roles-permissions", label: "Roles & Permissions", end: false },
  { to: "/admin/module-settings", label: "Module Settings", end: false },
  { to: "/admin/system-settings", label: "System Settings", end: false },
];

function AdminLayout() {
  return (
    <AppShell title="Admin">
      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `rounded-full px-4 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-amber-800 text-white"
                  : "bg-muted/60 text-foreground hover:bg-muted"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </AppShell>
  );
}

export default AdminLayout;