import { useMemo, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Pencil, Upload, User, UserPlus } from "lucide-react";
import { downloadImportTemplate, parseCSVString } from "./csv";
import {
  DEPARTMENT_OPTIONS,
  formatDateDisplay,
  inputClass,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  WORKSTREAM_OPTIONS,
  type Employee,
  type EmployeeFormValues,
  type OperationTask,
  type PriorityLevel,
  type TaskForm,
  type TaskStatus,
} from "./types";
import { ErrorNote, Field, Modal, PriorityBadge, StatusBadge } from "./ui";

const footer = "mt-5 flex justify-end gap-2 border-t border-border pt-4";
const btnGhost =
  "rounded-lg border border-input px-4 py-2 text-sm font-semibold text-foreground/80 hover:bg-muted/50 disabled:opacity-50";
const btnPrimary =
  "inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60";

/* ------------------------------ Task form ------------------------------ */

interface TaskFormModalProps {
  initial: TaskForm;
  editing: boolean;
  isAdmin: boolean;
  canAssignEmployee?: boolean;
  canEditTaskId?: boolean;
  sessionName: string;
  employees: Employee[];
  saving: boolean;
  error: string | null;
  onSubmit: (form: TaskForm) => void;
  onClose: () => void;
}

export function TaskFormModal({
  initial,
  editing,
  isAdmin,
  canAssignEmployee = false,
   canEditTaskId = true,
  sessionName,
  employees,
  saving,
  error,
  onSubmit,
  onClose,
}: TaskFormModalProps) {
  const [form, setForm] = useState<TaskForm>(initial);
  const set = <K extends keyof TaskForm>(key: K, value: TaskForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const active = employees.filter((e) => e.status === "Active");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Modal
      title={editing ? "Edit task" : "Create task"}
      subtitle="Task details and assignment"
      onClose={onClose}
      size="sm:max-w-3xl"
      z="z-[60]"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
         <Field label="Task ID">
  <input
    className={inputClass}
    value={form.taskId}
    readOnly={!canEditTaskId}
    onChange={(e) => set("taskId", e.target.value)}
    placeholder={canEditTaskId ? "PD-001" : "Generated automatically"}
  />
</Field>
          <Field label="Workstream">
            <input className={inputClass} list="workstream-options" value={form.workstream} onChange={(e) => set("workstream", e.target.value)} placeholder="Choose or type" />
            <datalist id="workstream-options">
              {WORKSTREAM_OPTIONS.map((w) => (
                <option key={w} value={w} />
              ))}
            </datalist>
          </Field>
        </div>

        <Field label="Task / activity" required>
          <textarea required rows={3} className={inputClass} value={form.taskActivity} onChange={(e) => set("taskActivity", e.target.value)} placeholder="Describe the task or activity" />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Priority">
            <select className={inputClass} value={form.priority} onChange={(e) => set("priority", e.target.value as PriorityLevel)}>
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </Field>

          <Field label="Assigned employee" required>
           {isAdmin || canAssignEmployee ? (
              <select required className={inputClass} value={form.employee} onChange={(e) => set("employee", e.target.value)}>
                {!active.some((e) => e.name === form.employee) && form.employee && (
                  <option value={form.employee}>{form.employee}</option>
                )}
                {active.map((e) => (
                  <option key={e.id} value={e.name}>
                    {e.name} ({e.role})
                  </option>
                ))}
              </select>
            ) : (
              <input readOnly className={`${inputClass} bg-muted`} value={sessionName} />
            )}
          </Field>

          <Field label="Primary responsible person" required>
            <input required className={inputClass} value={form.primaryResponsible} onChange={(e) => set("primaryResponsible", e.target.value)} placeholder="e.g. Software Developer" />
          </Field>
          <Field label="Supporting role">
            <input className={inputClass} value={form.supportingRole} onChange={(e) => set("supportingRole", e.target.value)} placeholder="e.g. Project Manager" />
          </Field>
          <Field label="Target date">
            <input type="date" className={inputClass} value={form.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
          </Field>
          <Field label="Status">
            <select className={inputClass} value={form.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Expected deliverable">
          <textarea rows={2} className={inputClass} value={form.expectedDeliverable} onChange={(e) => set("expectedDeliverable", e.target.value)} placeholder="Describe the expected output" />
        </Field>
        <Field label="Remarks / blockers">
          <textarea rows={2} className={inputClass} value={form.remarks} onChange={(e) => set("remarks", e.target.value)} placeholder="Additional remarks or blockers" />
        </Field>

        <ErrorNote text={error} />

        <div className={footer}>
          <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? "Saving..." : editing ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Task details ------------------------------ */

export function TaskViewModal({
  task,
  onEdit,
  onClose,
}: {
  task: OperationTask;
  onEdit: () => void;
  onClose: () => void;
}) {
  const box = "rounded-lg border border-border p-3";
  const label = "text-xs text-muted-foreground";
  return (
    <Modal title={task.taskId} subtitle={`Workstream: ${task.workstream}`} onClose={onClose} size="sm:max-w-xl">
      <div className="space-y-3 text-sm">
        <div className="rounded-lg border border-border bg-muted/50 p-3 font-medium text-foreground">{task.taskActivity}</div>

        <div className="grid grid-cols-2 gap-3">
          <div className={box}>
            <span className={label}>Priority</span>
            <div className="mt-1"><PriorityBadge priority={task.priority} /></div>
          </div>
          <div className={box}>
            <span className={label}>Status</span>
            <div className="mt-1"><StatusBadge status={task.status} /></div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className={box}>
            <span className={label}>Assigned employee</span>
            <p className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
              <User className="h-4 w-4 text-primary" />
              {task.employee || "—"}
            </p>
          </div>
          <div className={box}>
            <span className={label}>Primary responsible</span>
            <p className="mt-1 font-semibold text-foreground">{task.primaryResponsible || "—"}</p>
          </div>
          <div className={box}>
            <span className={label}>Supporting role</span>
            <p className="mt-1 text-foreground">{task.supportingRole || "—"}</p>
          </div>
          <div className={box}>
            <span className={label}>Target date</span>
            <p className="mt-1 font-semibold text-foreground">{formatDateDisplay(task.targetDate)}</p>
          </div>
        </div>

        <div className={box}>
          <span className={label}>Expected deliverable</span>
          <p className="mt-1 text-foreground">{task.expectedDeliverable || "—"}</p>
        </div>

        {task.remarks && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <span className="text-xs font-semibold text-amber-900">Remarks / blockers</span>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">{task.remarks}</p>
          </div>
        )}
      </div>

      <div className={footer}>
        <button type="button" onClick={onEdit} className={`${btnGhost} inline-flex items-center gap-1.5`}>
          <Pencil className="h-3.5 w-3.5" />
          Edit task
        </button>
        <button type="button" onClick={onClose} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800">
          Close
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ CSV import ------------------------------ */

export function ImportModal({
  defaultEmployee,
  saving,
  error,
  onConfirm,
  onClose,
}: {
  defaultEmployee: string;
  saving: boolean;
  error: string | null;
  onConfirm: (rows: TaskForm[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [readError, setReadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const rows = useMemo(() => parseCSVString(text, defaultEmployee), [text, defaultEmployee]);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result || ""));
      setReadError(null);
    };
    reader.onerror = () => setReadError("Could not read the file.");
    reader.readAsText(file);
  };

  return (
    <Modal title="Import tasks (CSV)" subtitle="Upload a file or paste rows. New tasks are added; existing tasks are not changed." onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2 text-xs text-foreground/80">
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              Columns: Task ID, Workstream, Task / Activity, Priority, Employee, Primary Responsible Person, Supporting Role, Expected Deliverable, Target Date, Status, Remarks
            </span>
          </div>
          <button type="button" onClick={downloadImportTemplate} className="inline-flex shrink-0 items-center justify-center gap-1 rounded bg-primary px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-primary/90">
            <Download className="h-3 w-3" />
            Template
          </button>
        </div>

        <Field label="Upload CSV file">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={onFile}
            className="block w-full cursor-pointer rounded-lg border border-input p-1 text-xs text-muted-foreground file:mr-4 file:rounded-lg file:border-0 file:bg-primary/5 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/10"
          />
        </Field>

        <Field label="Or paste CSV data">
          <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} font-mono text-xs`} placeholder="Task ID,Workstream,Task / Activity,Priority,..." />
        </Field>

        {text.trim() && (
          <p className={`flex items-center gap-1 text-xs font-semibold ${rows.length ? "text-green-700" : "text-red-600"}`}>
            {rows.length ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {rows.length} valid {rows.length === 1 ? "row" : "rows"} ready to import
              </>
            ) : (
              "No valid rows found. Check the headers and formatting."
            )}
          </p>
        )}
        <ErrorNote text={error || readError} />
      </div>

      <div className={footer}>
        <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>Cancel</button>
        <button type="button" disabled={saving || rows.length === 0} onClick={() => onConfirm(rows)} className={btnPrimary}>
          <Upload className="h-4 w-4" />
          {saving ? "Importing..." : `Import ${rows.length || ""} tasks`.trim()}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ Employee add / edit ------------------------------ */

export function EmployeeFormModal({
  mode,
  initial,
  saving,
  error,
  onSubmit,
  onClose,
}: {
  mode: "add" | "edit";
  initial: EmployeeFormValues;
  saving: boolean;
  error: string | null;
  onSubmit: (v: EmployeeFormValues) => void;
  onClose: () => void;
}) {
  const [v, setV] = useState<EmployeeFormValues>(initial);
  const set = (k: keyof EmployeeFormValues, val: string) => setV((s) => ({ ...s, [k]: val }));
  const depts = DEPARTMENT_OPTIONS.includes(v.dept) || !v.dept ? DEPARTMENT_OPTIONS : [v.dept, ...DEPARTMENT_OPTIONS];

  return (
    <Modal
      title={mode === "add" ? "Add employee" : "Edit employee"}
      subtitle={mode === "add" ? "A login account is created with a temporary password." : "Update employee details"}
      onClose={onClose}
      size="sm:max-w-xl"
      z="z-[70]"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(v);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Employee name" required>
            <input required className={inputClass} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Rahul" />
          </Field>
          <Field label="Designation" required>
            <input required className={inputClass} value={v.role} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Site Engineer" />
          </Field>
          <Field label="Work email" required hint={mode === "add" ? "Used as the login email." : undefined}>
            <input required type="email" className={inputClass} value={v.email} onChange={(e) => set("email", e.target.value)} placeholder="name@payaldecor.com" />
          </Field>
          <Field label="Phone number">
            <input type="tel" className={inputClass} value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="e.g. 9876543210" />
          </Field>
          {mode === "add" && (
  <Field label="Account Role" required>
    <select
      required
      className={inputClass}
      value={v.accountRole}
      onChange={(e) =>
        set("accountRole", e.target.value as "Employee" | "Manager")
      }
    >
      <option value="Employee">Employee</option>
      <option value="Manager">Manager</option>
    </select>
  </Field>
)}
          <Field label="Department" className="sm:col-span-2">
            <select className={inputClass} value={v.dept} onChange={(e) => set("dept", e.target.value)}>
              {depts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </Field>
        </div>

        <ErrorNote text={error} />

        <div className={footer}>
          <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
            {mode === "add" && <UserPlus className="h-4 w-4" />}
            {saving ? "Saving..." : mode === "add" ? "Add employee" : "Save changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ One-time credentials ------------------------------ */

export function CredentialsModal({
  credentials,
  onClose,
}: {
  credentials: { name: string; email: string; temporaryPassword: string };
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `Employee: ${credentials.name}\nEmail: ${credentials.email}\nTemporary Password: ${credentials.temporaryPassword}`
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal title="Employee created" subtitle="Login credentials generated" onClose={onClose} size="sm:max-w-md" z="z-[80]">
      <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Employee</p>
          <p className="font-semibold text-foreground">{credentials.name}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Login email</p>
          <p className="break-all font-medium text-foreground">{credentials.email}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Temporary password</p>
          <p className="mt-1 break-all rounded-lg border border-primary/20 bg-card p-3 font-mono font-bold text-primary">
            {credentials.temporaryPassword}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-amber-700">
        Share these credentials securely. The employee must change this password at first login. It will not be shown again after you close this window.
      </p>
      <div className={footer}>
        <button type="button" onClick={copy} className="rounded-lg border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">
          {copied ? "Copied" : "Copy credentials"}
        </button>
        <button type="button" onClick={onClose} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90">
          Close
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ Forced password change ------------------------------ */

export function PasswordChangeModal({
  loading,
  error,
  onSubmit,
}: {
  loading: boolean;
  error: string | null;
  onSubmit: (current: string, next: string, confirm: string) => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  return (
    // No onClose: the employee must set a new password to continue.
    <Modal title="Change temporary password" subtitle="Create a new password before using your dashboard." size="sm:max-w-md" z="z-[100]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(current, next, confirm);
        }}
        className="space-y-4"
      >
        <Field label="Temporary password" required>
          <input type="password" required autoComplete="current-password" className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password" required hint="At least 8 characters.">
          <input type="password" required minLength={8} autoComplete="new-password" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Confirm new password" required>
          <input type="password" required minLength={8} autoComplete="new-password" className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <ErrorNote text={error} />
        <button type="submit" disabled={loading} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
          {loading ? "Updating..." : "Change password"}
        </button>
      </form>
    </Modal>
  );
}
