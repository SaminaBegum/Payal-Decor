import { useMemo, useState } from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  DEPARTMENT_OPTIONS,
  inputClass,
  sameEmployee,
  type Employee,
  type OperationTask,
} from "./types";

interface Props {
  employees: Employee[];
  tasks: OperationTask[];
  onAdd: () => void;
  onEdit: (e: Employee) => void;
  onDeactivate: (e: Employee) => void;
  onReactivate: (e: Employee) => void;
}

const PAGE_SIZE = 8;

export function TeamTab({ employees, tasks, onAdd, onEdit, onDeactivate, onReactivate }: Props) {
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("All");
  const [page, setPage] = useState(1);

  const departments = useMemo(
    () =>
      Array.from(
        new Set([...DEPARTMENT_OPTIONS, ...employees.map((e) => e.department).filter(Boolean)])
      ),
    [employees]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter(
      (e) =>
        (!q ||
          [e.name, e.email, e.role, e.department].some((v) => v.toLowerCase().includes(q))) &&
        (dept === "All" || e.department === dept)
    );
  }, [employees, search, dept]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const assigned = (e: Employee) => tasks.filter((t) => sameEmployee(t.employee, e.name)).length;

  const summary = [
    { label: "Total", value: employees.length, icon: Users, color: "text-foreground bg-card border-border" },
    {
      label: "Active",
      value: employees.filter((e) => e.status !== "Inactive").length,
      icon: UserCheck,
      color: "text-foreground bg-card border-border",
    },
    {
      label: "Departments",
      value: new Set(employees.map((e) => e.department || "Unassigned")).size,
      icon: Building2,
      color: "text-foreground bg-card border-border",
    },
  ];

  const statusPill = (e: Employee) => (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
        e.status === "Inactive"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-green-200 bg-green-50 text-green-700"
      }`}
    >
      {e.status}
    </span>
  );

  const actions = (e: Employee) => (
    <div className="flex justify-end gap-1.5">
      <button
        type="button"
        onClick={() => onEdit(e)}
        className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
      >
        <Pencil className="h-3.5 w-3.5" />
        Edit
      </button>
      {e.status === "Inactive" ? (
        <button
          type="button"
          onClick={() => onReactivate(e)}
          className="rounded-lg border border-green-200 bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
        >
          Reactivate
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onDeactivate(e)}
          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Deactivate
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {summary.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className={`flex items-center justify-between rounded-lg border px-3 py-2.5 ${color}`}>
            <div>
              <p className="text-[11px] font-medium">{label}</p>
              <p className="text-xl font-bold">{value}</p>
            </div>
            <Icon className="hidden h-5 w-5 text-primary sm:block" />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-48">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, role..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          aria-label="Filter by department"
          value={dept}
          onChange={(e) => {
            setDept(e.target.value);
            setPage(1);
          }}
          className={`${inputClass} w-auto`}
        >
          <option value="All">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary/90"
        >
          <UserPlus className="h-4 w-4" />
          Add employee
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm font-semibold text-foreground/80">No employees found</p>
          <p className="mt-1 text-xs text-muted-foreground">Try another search term or department.</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Employee</th>
                    <th className="px-3 py-2.5">Designation</th>
                    <th className="px-3 py-2.5">Department</th>
                    <th className="px-3 py-2.5">Tasks</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((e) => (
                    <tr key={e.id} className="hover:bg-muted/50">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-bold text-primary">
                            {e.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{e.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{e.email || "No email"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-sm text-foreground/80">{e.role || "—"}</td>
                      <td className="px-3 py-2.5 text-sm text-foreground/80">{e.department || "—"}</td>
                      <td className="px-3 py-2.5 text-sm font-semibold text-foreground/80">{assigned(e)}</td>
                      <td className="px-3 py-2.5">{statusPill(e)}</td>
                      <td className="px-3 py-2.5">{actions(e)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="hidden space-y-2 max-md:block">
            {rows.map((e) => (
              <div key={e.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-bold text-primary">
                      {e.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{e.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{e.email || "No email"}</p>
                    </div>
                  </div>
                  {statusPill(e)}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {[e.role, e.department].filter(Boolean).join(" • ") || "—"} • {assigned(e)} tasks
                </p>
                <div className="mt-2 border-t border-border pt-2">{actions(e)}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{filtered.length} employee(s)</span>
            {pages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                  className="rounded border border-input bg-card p-1.5 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2">
                  Page {current} of {pages}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={current === pages}
                  onClick={() => setPage(current + 1)}
                  className="rounded border border-input bg-card p-1.5 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
