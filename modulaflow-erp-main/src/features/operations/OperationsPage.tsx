import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, CheckCircle2, CheckSquare, Layers, Users2, X } from "lucide-react";
import { AppShell } from "@/components/erp/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { api, errorText } from "./api";
import {
  CredentialsModal,
  EmployeeFormModal,
  ImportModal,
  PasswordChangeModal,
  TaskFormModal,
  TaskViewModal,
} from "./modals";
import { OverviewTab } from "./OverviewTab";
import { ReportsTab } from "./ReportsTab";
import { TasksTab } from "./TasksTab";
import { TeamTab } from "./TeamTab";
import {
  DEPARTMENT_OPTIONS,
  emptyTaskForm,
  getNextTaskId,
  sameEmployee,
  type AuthSession,
  type Employee,
  type EmployeeFormValues,
  type OperationTask,
  type PriorityLevel,
  type TabKey,
  type TaskForm,
  type TaskStatus,
} from "./types";

const mapEmployee = (item: any): Employee => ({
  id: String(item.id),
  name: item.full_name || "",
  email: item.email || "",
  role: item.designation || "",
  department: item.department || "",
  phone: item.phone || "",
  status: item.status === "Inactive" ? "Inactive" : "Active",
});

const mapTask = (item: any): OperationTask => ({
  id: String(item.id),
  taskId: item.taskId,
  workstream: item.workstream || "General",
  taskActivity: item.taskActivity || "",
  priority: (item.priority || "Medium") as PriorityLevel,
  employee: String(item.employee || ""),
  primaryResponsible: item.primaryResponsible || "",
  supportingRole: item.supportingRole || "",
  expectedDeliverable: item.expectedDeliverable || "",
  targetDate: item.targetDate ? String(item.targetDate).slice(0, 10) : "",
  status: (item.status || "Not Started") as TaskStatus,
  remarks: item.remarks || "",
  others: item.others || "",
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});

type Toast = { type: "success" | "error"; text: string } | null;

export default function OperationsPage() {
  const [session, setSession] = useState<AuthSession>(() => {
    const u = getCurrentUser();
    return u
      ? {
          name: u.name,
          email: u.email,
          role: u.role,
          isAdmin: u.isAdmin,
          mustChangePassword: u.mustChangePassword,
        }
      : { name: "", email: "", role: "", isAdmin: false, mustChangePassword: false };
  });

  const [activeTab, setActiveTab] = useState<TabKey>("tasks");
  const [tasks, setTasks] = useState<OperationTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);

  // Modals
  const [taskModal, setTaskModal] = useState<{ editingId: string | null; initial: TaskForm } | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewingTask, setViewingTask] = useState<OperationTask | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [employeeModal, setEmployeeModal] = useState<{
    mode: "add" | "edit";
    employee?: Employee;
    initial: EmployeeFormValues;
  } | null>(null);
  const [employeeError, setEmployeeError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{ name: string; email: string; temporaryPassword: string } | null>(null);
  const [showPasswordChange, setShowPasswordChange] = useState(
    Boolean(!session.isAdmin && session.mustChangePassword)
  );
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const notify = useCallback((type: "success" | "error", text: string) => setToast({ type, text }), []);

  // Auto-dismiss notifications
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Non-admins can never sit on the Team tab
  useEffect(() => {
    if (!session.isAdmin && activeTab === "team") setActiveTab("tasks");
  }, [session.isAdmin, activeTab]);

  /* ------------------------------ Data loading ------------------------------ */

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api("/operations");
      if (!Array.isArray(data.tasks)) throw new Error("Unable to load Operations tasks.");
      setTasks(data.tasks.map(mapTask));
    } catch (e) {
      setTasks([]);
      notify("error", errorText(e, "Unable to connect to the Operations database."));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!session.isAdmin) {
      setEmployees([]);
      return;
    }
    (async () => {
      try {
        const data = await api("/employees");
        if (!Array.isArray(data.employees)) throw new Error("Unable to load employees.");
        setEmployees(data.employees.map(mapEmployee));
      } catch (e) {
        setEmployees([]);
        notify("error", errorText(e, "Unable to load employees from the database."));
      }
    })();
  }, [session.isAdmin, notify]);

  // Task isolation: only admins see other people's tasks
  const visibleTasks = useMemo(
    () => (session.isAdmin ? tasks : tasks.filter((t) => sameEmployee(t.employee, session.name))),
    [tasks, session.isAdmin, session.name]
  );

  /* ------------------------------ Tasks ------------------------------ */

  const openCreate = () => {
    setTaskError(null);
    setTaskModal({
      editingId: null,
      initial: emptyTaskForm(getNextTaskId(tasks), session.isAdmin ? "" : session.name),
    });
  };

  const openEdit = (t: OperationTask) => {
    setTaskError(null);
    setViewingTask(null);
    setTaskModal({
      editingId: t.id,
      initial: {
        taskId: t.taskId,
        workstream: t.workstream,
        taskActivity: t.taskActivity,
        priority: t.priority,
        employee: t.employee || session.name,
        primaryResponsible: t.primaryResponsible,
        supportingRole: t.supportingRole,
        expectedDeliverable: t.expectedDeliverable,
        targetDate: t.targetDate,
        status: t.status,
        remarks: t.remarks,
      },
    });
  };

  const saveTask = async (form: TaskForm) => {
    if (!taskModal) return;
    if (!form.taskActivity.trim()) return setTaskError("Please enter the task / activity description.");
    if (!form.primaryResponsible.trim()) return setTaskError("Please enter the primary responsible person.");
    if (session.isAdmin && !form.employee.trim()) return setTaskError("Please choose an assigned employee.");

    let taskId = form.taskId.trim().toUpperCase();
    if (!taskId) taskId = getNextTaskId(tasks);
    else if (!taskId.startsWith("PD-")) taskId = `PD-${taskId}`;

    const payload = {
      ...form,
      taskId,
      employee: session.isAdmin ? form.employee : session.name,
      others: "",
    };
    const editing = taskModal.editingId;

    setSaving(true);
    setTaskError(null);
    try {
      const data = await api(editing ? `/operations/${editing}` : "/operations", editing ? "PUT" : "POST", payload);
      if (!data.task) throw new Error(`Unable to ${editing ? "update" : "create"} task.`);
      await loadTasks();
      setTaskModal(null);
      notify("success", editing ? `Task ${taskId} updated.` : `Task ${taskId} created and assigned to ${payload.employee}.`);
    } catch (e) {
      setTaskError(errorText(e, "Unable to save task to the database."));
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = async (t: OperationTask) => {
    if (!window.confirm(`Delete task ${t.taskId} ("${t.taskActivity.slice(0, 40)}...")? This cannot be undone.`)) return;
    try {
      await api(`/operations/${t.id}`, "DELETE");
      setTasks((cur) => cur.filter((x) => x.id !== t.id));
      if (viewingTask?.id === t.id) setViewingTask(null);
      notify("success", `Task ${t.taskId} deleted.`);
    } catch (e) {
      notify("error", errorText(e, "Unable to delete task."));
    }
  };

  const changeStatus = async (t: OperationTask, status: TaskStatus) => {
    try {
      await api(`/operations/${t.id}/status`, "PATCH", { status });
      setTasks((cur) => cur.map((x) => (x.id === t.id ? { ...x, status } : x)));
      notify("success", `${t.taskId} is now ${status}.`);
    } catch (e) {
      notify("error", errorText(e, "Unable to update task status."));
    }
  };

  const importTasks = async (rows: TaskForm[]) => {
    const used = new Set(tasks.map((t) => t.taskId));
    const prepared: TaskForm[] = [];
    for (const row of rows) {
      let id = row.taskId;
      if (!id || used.has(id)) id = getNextTaskId([...tasks, ...prepared]);
      used.add(id);
      prepared.push({ ...row, taskId: id, employee: session.isAdmin ? row.employee : session.name });
    }

    setSaving(true);
    setImportError(null);
    let done = 0;
    let failure = "";
    try {
      for (const row of prepared) {
        try {
          await api("/operations", "POST", { ...row, targetDate: row.targetDate || null, others: "" });
          done++;
        } catch (e) {
          failure = `Failed at ${row.taskId}: ${errorText(e, "unable to import")}`;
          break;
        }
      }
      if (done > 0) await loadTasks();
      if (done === prepared.length) {
        setShowImport(false);
        notify("success", `Imported ${done} tasks.`);
      } else {
        // Keep the dialog open so the user can see what happened and retry the rest.
        setImportError(`Imported ${done} of ${prepared.length} tasks. ${failure}`);
        if (done > 0) notify("error", `Imported ${done} of ${prepared.length} tasks.`);
      }
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------ Employees ------------------------------ */

  const openAddEmployee = () => {
    setEmployeeError(null);
    setEmployeeModal({
      mode: "add",
     initial: {
  name: "",
  role: "",
  accountRole: "Employee",
  dept: DEPARTMENT_OPTIONS[0] ?? "",
  email: "",
  phone: "",
},
    });
  };

  const openEditEmployee = (e: Employee) => {
    setEmployeeError(null);
    setEmployeeModal({
      mode: "edit",
      employee: e,
      initial: {
  name: e.name,
  role: e.role,
  accountRole: "Employee",
  dept: e.department,
  email: e.email,
  phone: e.phone || "",
},
    });
  };

  const saveEmployee = async (v: EmployeeFormValues) => {
    if (!employeeModal) return;
    if (!v.name.trim()) return setEmployeeError("Please enter the employee name.");

    const body = {
      full_name: v.name.trim().charAt(0).toUpperCase() + v.name.trim().slice(1),
      email: v.email.trim(),
      phone: v.phone.trim(),
      designation: v.role.trim(),
      department: v.dept.trim(),
    };

    setSaving(true);
    setEmployeeError(null);
    try {
      if (employeeModal.mode === "edit" && employeeModal.employee) {
        const emp = employeeModal.employee;
        const data = await api(`/employees/${emp.id}`, "PUT", { ...body, status: emp.status });
        if (!data.employee) throw new Error("Unable to update employee.");
        const saved = mapEmployee(data.employee);
        setEmployees((cur) => cur.map((x) => (x.id === saved.id ? saved : x)));
        notify("success", `${saved.name} updated.`);
      } else {
       const data = await api("/employees", "POST", {
  ...body,
  role: v.accountRole,
  status: "Active",
});
        if (!data.employee || !data.loginCredentials?.temporaryPassword) {
          throw new Error("Unable to create employee login account.");
        }
        const saved = mapEmployee(data.employee);
        setEmployees((cur) => [...cur, saved]);
        // Temporary credentials stay in memory only.
        setCredentials({
          name: saved.name,
          email: data.loginCredentials.email,
          temporaryPassword: data.loginCredentials.temporaryPassword,
        });
        notify("success", `${saved.name} and login account created.`);
      }
      setEmployeeModal(null);
    } catch (e) {
      setEmployeeError(errorText(e, "Unable to save employee."));
    } finally {
      setSaving(false);
    }
  };

  const setEmployeeStatus = async (emp: Employee, status: "Active" | "Inactive") => {
    if (status === "Inactive" && !window.confirm(`Deactivate ${emp.name}?`)) return;
    try {
      if (status === "Inactive") {
        await api(`/employees/${emp.id}`, "DELETE");
      } else {
        await api(`/employees/${emp.id}`, "PUT", {
          full_name: emp.name,
          email: emp.email,
          phone: emp.phone || "",
          designation: emp.role,
          department: emp.department,
          status: "Active",
        });
      }
      setEmployees((cur) => cur.map((x) => (x.id === emp.id ? { ...x, status } : x)));
      notify("success", `${emp.name} ${status === "Inactive" ? "deactivated" : "reactivated"}.`);
    } catch (e) {
      notify("error", errorText(e, "Unable to update employee."));
    }
  };

  /* ------------------------------ Password change ------------------------------ */

  const changePassword = async (current: string, next: string, confirm: string) => {
    setPasswordError(null);
    if (!current || !next || !confirm) return setPasswordError("Please fill in all password fields.");
    if (next.length < 8) return setPasswordError("Your new password must contain at least 8 characters.");
    if (next !== confirm) return setPasswordError("New password and confirmation do not match.");
    if (current === next) return setPasswordError("Your new password must be different from your temporary password.");

    setPasswordLoading(true);
    try {
      await api("/auth/change-password", "POST", { currentPassword: current, newPassword: next });
      setSession((s) => ({ ...s, mustChangePassword: false }));
      setShowPasswordChange(false);
      notify("success", "Password changed. You can now access your assigned tasks.");
    } catch (e) {
      setPasswordError(errorText(e, "Unable to change your password. Please try again."));
    } finally {
      setPasswordLoading(false);
    }
  };

  /* ------------------------------ Render ------------------------------ */

  const tabs: { key: TabKey; label: string; icon: typeof Layers; count?: number }[] = [
    { key: "overview", label: "Overview", icon: Layers },
    { key: "tasks", label: "Tasks", icon: CheckSquare, count: visibleTasks.length },
    { key: "reports", label: "Reports", icon: BarChart3 },
    ...(session.isAdmin
      ? [{ key: "team" as TabKey, label: "Team", icon: Users2, count: employees.length }]
      : []),
  ];

  return (
    <AppShell title="Operations">
      <div className="mx-auto max-w-7xl space-y-4 p-3 sm:p-4 md:p-6">
        {/* Tabs */}
        <nav role="tablist" className="-mx-3 flex gap-1 overflow-x-auto border-b border-border px-3 sm:mx-0 sm:px-0">
          {tabs.map(({ key, label, icon: Icon, count }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(key)}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Tab content */}
        {activeTab === "overview" && (
          <OverviewTab tasks={visibleTasks} isAdmin={session.isAdmin} sessionName={session.name} onView={setViewingTask} />
        )}
        {activeTab === "tasks" && (
          <TasksTab
            tasks={visibleTasks}
            loading={loading}
            isAdmin={session.isAdmin}
            sessionName={session.name}
            onRefresh={() => void loadTasks()}
            onCreate={openCreate}
            onImport={() => {
              setImportError(null);
              setShowImport(true);
            }}
            onView={setViewingTask}
            onEdit={openEdit}
            onDelete={deleteTask}
            onStatusChange={changeStatus}
          />
        )}
        {activeTab === "reports" && (
          <ReportsTab tasks={visibleTasks} employees={employees} isAdmin={session.isAdmin} sessionName={session.name} />
        )}
        {activeTab === "team" && session.isAdmin && (
          <TeamTab
            employees={employees}
            tasks={tasks}
            onAdd={openAddEmployee}
            onEdit={openEditEmployee}
            onDeactivate={(e) => void setEmployeeStatus(e, "Inactive")}
            onReactivate={(e) => void setEmployeeStatus(e, "Active")}
          />
        )}
      </div>

      {/* Notifications (above modals) */}
      {toast && (
        <div
          role="status"
          className={`fixed left-1/2 top-4 z-[120] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between gap-2 rounded-xl border p-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="rounded p-1 text-muted-foreground hover:text-foreground/80">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Modals */}
      {taskModal && (
        <TaskFormModal
          initial={taskModal.initial}
          editing={Boolean(taskModal.editingId)}
          isAdmin={session.isAdmin}
          sessionName={session.name}
          employees={employees}
          saving={saving}
          error={taskError}
          onSubmit={saveTask}
          onClose={() => setTaskModal(null)}
        />
      )}
      {viewingTask && (
        <TaskViewModal task={viewingTask} onEdit={() => openEdit(viewingTask)} onClose={() => setViewingTask(null)} />
      )}
      {showImport && (
        <ImportModal
          defaultEmployee={session.name}
          saving={saving}
          error={importError}
          onConfirm={importTasks}
          onClose={() => setShowImport(false)}
        />
      )}
      {employeeModal && (
        <EmployeeFormModal
          mode={employeeModal.mode}
          initial={employeeModal.initial}
          saving={saving}
          error={employeeError}
          onSubmit={saveEmployee}
          onClose={() => setEmployeeModal(null)}
        />
      )}
      {credentials && <CredentialsModal credentials={credentials} onClose={() => setCredentials(null)} />}
      {showPasswordChange && (
        <PasswordChangeModal loading={passwordLoading} error={passwordError} onSubmit={changePassword} />
      )}
    </AppShell>
  );
}
