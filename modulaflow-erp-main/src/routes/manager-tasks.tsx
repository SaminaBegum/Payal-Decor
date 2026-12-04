
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";

import { ManagerShell } from "@/components/erp/ManagerShell";
import { TaskFormModal, TaskViewModal } from "@/features/operations/modals";
import { api, errorText } from "@/features/operations/api";
import {
  emptyTaskForm,
  formatDateDisplay,
  type Employee,
  type OperationTask,
  type TaskForm,
  type TaskStatus,
} from "@/features/operations/types";
import { getCurrentUser } from "@/lib/auth";

function toDateInput(value?: string | null) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeTask(task: Record<string, unknown>): OperationTask {
  return {
    id: String(task.id ?? ""),
    taskId: String(task.taskId ?? ""),
    workstream: String(task.workstream ?? ""),
    taskActivity: String(task.taskActivity ?? ""),
    priority: String(task.priority ?? "Medium") as OperationTask["priority"],
    employee: String(task.employee ?? ""),
    primaryResponsible: String(task.primaryResponsible ?? ""),
    supportingRole: String(task.supportingRole ?? ""),
    expectedDeliverable: String(task.expectedDeliverable ?? ""),
    targetDate: String(task.targetDate ?? ""),
    status: String(task.status ?? "Not Started") as TaskStatus,
    remarks: String(task.remarks ?? ""),
    others: String(task.others ?? ""),
    createdAt: String(task.createdAt ?? ""),
    updatedAt: String(task.updatedAt ?? ""),
  };
}

export default function ManagerTasksPage() {
  const user = getCurrentUser();

  const [tasks, setTasks] = useState<OperationTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [department, setDepartment] = useState(user?.department ?? "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [taskError, setTaskError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<OperationTask | null>(null);
  const [viewingTask, setViewingTask] = useState<OperationTask | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [taskResponse, teamResponse] = await Promise.all([
        api("/manager/operations"),
        api("/manager/team"),
      ]);

      setTasks(
        (taskResponse.tasks ?? []).map((task: Record<string, unknown>) =>
          normalizeTask(task)
        )
      );

      setEmployees(
        (teamResponse.employees ?? []).map(
          (employee: Record<string, unknown>) => ({
            id: String(employee.id),
            name: String(employee.full_name ?? ""),
            email: String(employee.email ?? ""),
            role: "Employee",
            department: String(employee.department ?? ""),
            status: "Active" as const,
          })
        )
      );

      setDepartment(teamResponse.department ?? "");
    } catch (err) {
      setError(errorText(err, "Unable to load department tasks."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch =
        !query ||
        [
          task.taskId,
          task.taskActivity,
          task.workstream,
          task.employee,
        ].some((value) => value.toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === "All" || task.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" || task.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, search, statusFilter, priorityFilter]);

  const counts = useMemo(
    () => ({
      total: tasks.length,
      progress: tasks.filter((t) => t.status === "In Progress").length,
      completed: tasks.filter((t) => t.status === "Completed").length,
    }),
    [tasks]
  );

  const openCreate = () => {
    setEditingTask(null);
    setTaskError(null);
    setSuccess("");
    setFormOpen(true);
  };

  const openEdit = (task: OperationTask) => {
    setViewingTask(null);
    setEditingTask(task);
    setTaskError(null);
    setSuccess("");
    setFormOpen(true);
  };

  const getInitialForm = (): TaskForm => {
    if (!editingTask) {
      return {
        ...emptyTaskForm("", employees[0]?.name ?? ""),
        priority: "Medium",
        status: "Not Started",
      };
    }

    return {
      taskId: editingTask.taskId,
      workstream: editingTask.workstream,
      taskActivity: editingTask.taskActivity,
      priority: editingTask.priority,
      employee: editingTask.employee,
      primaryResponsible: editingTask.primaryResponsible,
      supportingRole: editingTask.supportingRole,
      expectedDeliverable: editingTask.expectedDeliverable,
      targetDate: toDateInput(editingTask.targetDate),
      status: editingTask.status,
      remarks: editingTask.remarks,
    };
  };

  const saveTask = async (form: TaskForm) => {
    setSaving(true);
    setTaskError(null);
    setSuccess("");

    try {
      if (editingTask) {
        await api(
          `/manager/operations/${editingTask.id}`,
          "PUT",
          form
        );
        setSuccess("Task updated successfully.");
      } else {
        await api("/manager/operations", "POST", form);
        setSuccess("Task created successfully.");
      }

      setFormOpen(false);
      setEditingTask(null);
      await loadData();
    } catch (err) {
      setTaskError(errorText(err, "Unable to save task."));
    } finally {
      setSaving(false);
    }
  };

  const statusClass = (status: string) => {
    switch (status) {
      case "Completed":
        return "bg-emerald-500/10 text-emerald-600";
      case "In Progress":
        return "bg-blue-500/10 text-blue-600";
      case "Blocked":
        return "bg-red-500/10 text-red-600";
      case "On Hold":
        return "bg-amber-500/10 text-amber-600";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <ManagerShell title="Team Tasks">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-foreground">
              Team Tasks
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create, assign, and monitor tasks for employees in your department.
            </p>
            {department && (
              <p className="mt-2 text-sm font-medium text-primary">
                Department: {department}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={openCreate}
              disabled={employees.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Create Task
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            <button onClick={loadData} className="ml-auto font-semibold">
              Retry
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Total Tasks</p>
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <p className="mt-3 text-3xl font-bold">{counts.total}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">In Progress</p>
              <Users className="h-5 w-5 text-blue-500" />
            </div>
            <p className="mt-3 text-3xl font-bold">{counts.progress}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Completed</p>
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            </div>
            <p className="mt-3 text-3xl font-bold">{counts.completed}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search task ID, activity, workstream or employee..."
                className="w-full rounded-lg border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="All">All statuses</option>
              {["Not Started", "In Progress", "Completed", "On Hold", "Blocked", "Pending", "Under Review"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="All">All priorities</option>
              {["Critical", "Urgent", "High", "Medium", "Low"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Department Tasks</h3>
            <span className="text-sm text-muted-foreground">
              {filteredTasks.length} of {tasks.length} tasks
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading department tasks...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="py-14 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 font-medium">No tasks found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create a task or adjust your search and filters.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl border border-border p-4 transition hover:border-primary/40"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-primary">{task.taskId}</span>
                        <span className="text-xs text-muted-foreground">{task.workstream}</span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(task.status)}`}>
                          {task.status}
                        </span>
                      </div>

                      <h4 className="mt-2 font-semibold text-foreground">
                        {task.taskActivity}
                      </h4>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-4 w-4" />
                          {task.employee}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-4 w-4" />
                          {formatDateDisplay(task.targetDate)}
                        </span>
                        <span>Priority: {task.priority}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() => setViewingTask(task)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                      >
                        <Eye className="h-4 w-4" />
                        View
                      </button>
                      <button
                        onClick={() => openEdit(task)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {formOpen && (
        <TaskFormModal
          initial={getInitialForm()}
          editing={Boolean(editingTask)}
          isAdmin={false}
          canAssignEmployee={true}
          canEditTaskId={false}
          sessionName={user?.name ?? "Manager"}
          employees={employees}
          saving={saving}
          error={taskError}
          onSubmit={saveTask}
          onClose={() => {
            if (!saving) {
              setFormOpen(false);
              setEditingTask(null);
            }
          }}
        />
      )}

      {viewingTask && (
        <TaskViewModal
          task={viewingTask}
          onEdit={() => openEdit(viewingTask)}
          onClose={() => setViewingTask(null)}
        />
      )}
    </ManagerShell>
  );
}
