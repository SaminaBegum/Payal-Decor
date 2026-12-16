import { ADMIN_API, adminFetch } from "@/lib/adminApi";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Calculator,
  FileText,
  ShoppingCart,
  ClipboardList,
  LifeBuoy,
  Factory,
  Boxes,
  ShoppingBag,
  Truck,
  Wrench,
  ReceiptIndianRupee,
  Wallet,
  BookOpen,
  BarChart3,
  Settings,
  ChevronDown,
  Menu,
  CheckSquare,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import "@/i18n";

import { useEffect as useEffectMS, useState as useStateMS } from "react";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/UserMenu";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { HeaderActions } from "@/components/erp/HeaderActions";
import { GlobalSearch } from "@/components/erp/GlobalSearch";

interface NavItem {
  label: string;
  icon: LucideIcon;
  to?: string;
}

const NAV: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/" },
  { label: "Operations", icon: CheckSquare, to: "/operations" },

  { label: "Support Tickets", icon: LifeBuoy, to: "/admin/support" },
  { label: "CRM", icon: Users, to: "/crm" },
  { label: "Projects", icon: FolderKanban, to: "/projects" },
  { label: "Estimation & BOQ", icon: Calculator, to: "/estimation" },
  { label: "Quotations", icon: FileText, to: "/quotations" },
  { label: "Sales Orders", icon: ShoppingCart, to: "/sales-orders" },
  { label: "Work Orders", icon: ClipboardList, to: "/work-orders" },
  { label: "Production", icon: Factory, to: "/production" },
  { label: "Inventory", icon: Boxes, to: "/inventory" },
  { label: "Purchase", icon: ShoppingBag, to: "/purchase" },
  { label: "Vendors", icon: Users, to: "/vendors" },
  { label: "Dispatch & Delivery", icon: Truck, to: "/dispatch" },
  { label: "Installation", to: "/installation", icon: Wrench },
  { label: "Invoicing", icon: ReceiptIndianRupee, to: "/invoicing" },
  { label: "Payments", icon: Wallet, to: "/payments" },
  { label: "Accounts", icon: BookOpen, to: "/accounts" },
  { label: "Reports", icon: BarChart3, to: "/reports" },
  { label: "Masters", icon: Boxes, to: "/masters" },
  { label: "Admin", icon: Settings, to: "/admin" },
];

// Only pages that really exist are searchable
const SEARCH_ITEMS = NAV.flatMap((n) =>
  n.to ? [{ label: n.label, icon: n.icon, to: n.to }] : [],
);

function Sidebar({
  open,
  collapsed,
  onNavigate,
}: {
  open: boolean;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [operationsOpen, setOperationsOpen] = useState(
    pathname.startsWith("/operations") ||
      pathname.startsWith("/admin/leaves") ||
      pathname.startsWith("/admin/attendance"),
  );

  const [hiddenModules, setHiddenModules] = useStateMS<string[]>([]);

  useEffectMS(() => {
    const loadHidden = async () => {
      try {
        const token =
          localStorage.getItem("token") ??
          localStorage.getItem("authToken") ??
          localStorage.getItem("accessToken");
        const res = await adminFetch(ADMIN_API + "/module-settings", {
          headers: token ? { Authorization: "Bearer " + token } : {},
        });
        if (!res.ok) return;
        const list: { name: string; enabled: boolean }[] = await res.json();
        setHiddenModules(list.filter((m) => !m.enabled).map((m) => m.name));
      } catch {
        // request failed: sidebar stays unchanged
      }
    };
    loadHidden();
    window.addEventListener("modules-changed", loadHidden);
    return () => window.removeEventListener("modules-changed", loadHidden);
  }, []);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200",
        // Mobile: slides in as a drawer. Desktop: visible unless collapsed.
        open ? "translate-x-0" : "-translate-x-full",
        collapsed ? "lg:-translate-x-full" : "lg:translate-x-0",
      )}
    >
      <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-4">
        <div className="flex h-20 items-center border-b border-sidebar-border px-4 py-2">
          <img
            src="/logo.png"
            alt="Payal Decor Logo"
            className="h-16 w-full object-contain"
            onError={() => {
              console.error("Payal Decor logo failed to load");
            }}
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <p className="px-3 pb-2 pt-3 text-[10px] font-semibold tracking-[0.16em] text-sidebar-foreground/45">
          {t("modules", { defaultValue: "MODULES" })}
        </p>

        <ul className="space-y-0.5">
          {NAV.filter((item) => !hiddenModules.includes(item.label)).map((item) => {
            const active =
              item.to === pathname ||
              Boolean(item.to && item.to !== "/" && pathname.startsWith(`${item.to}/`));

            const content = (
              <>
                <item.icon className="size-[18px] shrink-0" />

                <span className="flex-1 truncate">
                  {t(`nav.${item.label}`, { defaultValue: item.label })}
                </span>

                {!item.to && (
                  <span className="rounded-full bg-sidebar-accent px-2 py-0.5 text-[9px] uppercase tracking-wide text-sidebar-foreground/50">
                    {t("soon", { defaultValue: "soon" })}
                  </span>
                )}
              </>
            );

            const base =
              "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors";

            return (
              <li key={item.label}>
                {item.label === "Operations" ? (
                  <div>
                    <button
                      type="button"
                      onClick={() => setOperationsOpen((value) => !value)}
                      aria-expanded={operationsOpen}
                      className={cn(
                        base,
                        active
                          ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                          : "text-sidebar-foreground/85 hover:bg-sidebar-accent",
                      )}
                    >
                      <item.icon className="size-[18px] shrink-0" />
                      <span className="flex-1 truncate">
                        {t("nav.Operations", { defaultValue: "Operations" })}
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 transition-transform",
                          operationsOpen && "rotate-180",
                        )}
                      />
                    </button>

                    {operationsOpen && (
                      <ul className="ml-5 mt-1 space-y-0.5 border-l border-sidebar-border pl-3">
                        <li>
                          <Link
                            to="/operations"
                            onClick={onNavigate}
                            className={cn(
                              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                              pathname === "/operations"
                                ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                                : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
                            )}
                          >
                            <LayoutDashboard className="size-4 shrink-0" />
                            <span className="truncate">Overview</span>
                          </Link>
                        </li>

                        <li>
                          <Link
                            to="/admin/leaves"
                            onClick={onNavigate}
                            className={cn(
                              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                              pathname === "/admin/leaves"
                                ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                                : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
                            )}
                          >
                            <ClipboardList className="size-4 shrink-0" />
                            <span className="truncate">Leave Management</span>
                          </Link>
                        </li>
                        <li>
                          <Link
                            to="/admin/attendance"
                            onClick={onNavigate}
                            className={cn(
                              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                              pathname === "/admin/attendance"
                                ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                                : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
                            )}
                          >
                            <CalendarDays className="size-4 shrink-0" />
                            <span className="truncate">Attendance Management</span>
                          </Link>
                        </li>
                      </ul>
                    )}
                  </div>
                ) : item.to ? (
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    className={cn(
                      base,
                      active
                        ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent",
                    )}
                  >
                    {content}
                  </Link>
                ) : (
                  <span className={cn(base, "cursor-not-allowed text-sidebar-foreground/45")}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border px-5 py-4 text-xs text-sidebar-foreground/60">
        <p className="font-semibold tracking-wide text-sidebar-foreground/80">PAYAL DECOR ERP</p>
        <p>v1.0.0</p>
      </div>
    </aside>
  );
}

const COLLAPSE_KEY = "erp-sidebar-collapsed";

export function AppShell({
  title = "",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); // mobile drawer
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  }); // desktop sidebar

  const toggleMenu = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const next = !collapsed;
      setCollapsed(next);
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable: still works for this session */
      }
    } else {
      setOpen((v) => !v);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Sidebar open={open} collapsed={collapsed} onNavigate={() => setOpen(false)} />

      {open && (
        <button
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-foreground/30 lg:hidden"
        />
      )}

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-0" : "lg:pl-60")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card px-4 lg:px-6">
          <button
            onClick={toggleMenu}
            aria-label="Toggle navigation"
            title="Show / hide menu"
            className="rounded-md p-2 text-muted-foreground hover:bg-muted"
          >
            <Menu className="size-5" />
          </button>

          <h1 className="text-base font-semibold">
            {t(`nav.${title}`, { defaultValue: title })}
          </h1>

          <GlobalSearch items={SEARCH_ITEMS} />

          <div className="ml-auto flex items-center gap-2">
            <HeaderActions />

            <LanguageSwitcher />

            <div className="mx-2 hidden items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm lg:flex">
              Payal Decor Pvt. Ltd.
              <ChevronDown className="size-4 text-muted-foreground" />
            </div>

            <UserMenu />
          </div>
        </header>

        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
