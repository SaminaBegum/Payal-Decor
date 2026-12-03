export const API_BASE = (
  import.meta.env["VITE_API_URL"] || "http://localhost:5000/api"
).replace(/\/+$/, "");

export type PriorityLevel = "Critical" | "Urgent" | "High" | "Medium" | "Low";
export type TaskStatus =
  | "Not Started"
  | "In Progress"
  | "Completed"
  | "On Hold"
  | "Blocked"
  | "Pending"
  | "Under Review";

export type TabKey = "overview" | "tasks" | "reports" | "team";

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  phone?: string;
  status: "Active" | "Inactive";
}

export interface AuthSession {
  name: string;
  email: string;
  role: string;
  isAdmin: boolean;
  mustChangePassword?: boolean;
}

export interface OperationTask {
  id: string;
  taskId: string; // PD-001, PD-002 ...
  workstream: string;
  taskActivity: string;
  priority: PriorityLevel;
  employee: string;
  primaryResponsible: string;
  supportingRole: string;
  expectedDeliverable: string;
  targetDate: string; // YYYY-MM-DD
  status: TaskStatus;
  remarks: string;
  others: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Fields the task form edits (no database id). */
export interface TaskForm {
  taskId: string;
  workstream: string;
  taskActivity: string;
  priority: PriorityLevel;
  employee: string;
  primaryResponsible: string;
  supportingRole: string;
  expectedDeliverable: string;
  targetDate: string;
  status: TaskStatus;
  remarks: string;
}

export interface EmployeeFormValues {
  name: string;
  role: string;
  accountRole: "Employee" | "Manager";
  dept: string;
  email: string;
  phone: string;
}

export const WORKSTREAM_OPTIONS = [
  "Software & Operations",
  "Data & Documentation",
  "Business Development",
  "Company Profile",
  "Resource Allocation",
  "Business Automation",
  "Marketing",
  "Website",
  "Reporting & Governance",
  "Invoice & Billing Module",
  "User Accounts & Access",
  "Software Rollout & Adoption",
  "Operations & Project Control",
  "Quality Assurance & Sign-off",
  "Production",
  "Procurement",
  "Design & CAD",
  "Site & Installation",
  "Quality & QA",
  "Logistics",
  "Accounts & Admin",
  "Sales & CRM",
  "Maintenance",
];

/** Departments are people groupings, not task workstreams. Edit freely. */
export const DEPARTMENT_OPTIONS = [
  "Software & Operations",
  "Design & CAD",
  "Production",
  "Procurement",
  "Site & Installation",
  "Quality & QA",
  "Logistics",
  "Accounts & Admin",
  "Sales & CRM",
  "Marketing",
  "Business Development",
  "Maintenance",
];

export const STATUS_OPTIONS: TaskStatus[] = [
  "Not Started",
  "In Progress",
  "Completed",
  "On Hold",
  "Blocked",
  "Pending",
  "Under Review",
];

export const PRIORITY_OPTIONS: PriorityLevel[] = [
  "Critical",
  "Urgent",
  "High",
  "Medium",
  "Low",
];

export const inputClass =
  "w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

export function getNextTaskId(tasks: { taskId: string }[]): string {
  let max = 0;
  for (const t of tasks) {
    if (t.taskId?.startsWith("PD-")) {
      const n = parseInt(t.taskId.replace(/^PD-/, ""), 10);
      if (!isNaN(n) && n > max) max = n;
    }
  }
  return `PD-${String(max + 1).padStart(3, "0")}`;
}

export const emptyTaskForm = (taskId: string, employee: string): TaskForm => ({
  taskId,
  workstream: "Software & Operations",
  taskActivity: "",
  priority: "High",
  employee,
  primaryResponsible: "",
  supportingRole: "",
  expectedDeliverable: "",
  targetDate: new Date().toISOString().slice(0, 10),
  status: "Not Started",
  remarks: "",
});

export function formatDateDisplay(val: string) {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Task.employee holds a short name ("Disha"); employee.name may be a full name. */
export function sameEmployee(a: string, b: string) {
  const x = (a || "").trim().toLowerCase();
  const y = (b || "").trim().toLowerCase();
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}
