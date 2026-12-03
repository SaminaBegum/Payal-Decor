import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Target,
  X,
} from "lucide-react";
import type { PriorityLevel, TaskStatus } from "./types";

/* ------------------------------ Badges ------------------------------ */

const WS_COLORS = [
  "bg-violet-50 text-violet-700 border-violet-200",
  "bg-teal-50 text-teal-700 border-teal-200",
  "bg-emerald-50 text-emerald-700 border-emerald-200",
  "bg-sky-50 text-sky-700 border-sky-200",
  "bg-indigo-50 text-indigo-700 border-indigo-200",
  "bg-pink-50 text-pink-700 border-pink-200",
  "bg-amber-50 text-amber-700 border-amber-200",
  "bg-cyan-50 text-cyan-700 border-cyan-200",
  "bg-orange-50 text-orange-700 border-orange-200",
  "bg-rose-50 text-rose-700 border-rose-200",
];

/** Stable colour per workstream name, so new workstreams never need a code change. */
export function workstreamColor(ws: string) {
  let h = 0;
  for (const c of ws) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return WS_COLORS[h % WS_COLORS.length];
}

const PRIORITY_STYLE: Record<PriorityLevel, { wrap: string; dot: string }> = {
  Critical: { wrap: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500 animate-pulse" },
  Urgent: { wrap: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500 animate-pulse" },
  High: { wrap: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  Medium: { wrap: "border-blue-200 bg-blue-50 text-blue-700", dot: "bg-blue-500" },
  Low: { wrap: "border-border bg-muted/50 text-muted-foreground", dot: "bg-gray-400" },
};

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const s = PRIORITY_STYLE[priority] ?? PRIORITY_STYLE.Medium;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${s.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {priority}
    </span>
  );
}

const STATUS_STYLE: Record<TaskStatus, { wrap: string; icon: ReactNode }> = {
  Completed: {
    wrap: "border-green-200 bg-green-50 text-green-700",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  "In Progress": {
    wrap: "border-blue-200 bg-blue-50 text-blue-700",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  "On Hold": {
    wrap: "border-amber-200 bg-amber-50 text-amber-800",
    icon: <PauseCircle className="h-3.5 w-3.5" />,
  },
  Blocked: {
    wrap: "border-rose-200 bg-rose-50 text-rose-700",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  "Under Review": {
    wrap: "border-purple-200 bg-purple-50 text-purple-700",
    icon: <Target className="h-3.5 w-3.5" />,
  },
  "Not Started": {
    wrap: "border-border bg-muted/50 text-muted-foreground",
    icon: <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />,
  },
  Pending: {
    wrap: "border-border bg-muted/50 text-muted-foreground",
    icon: <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />,
  },
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE["Not Started"];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${s.wrap}`}
    >
      {s.icon}
      {status}
    </span>
  );
}

/* ------------------------------ Modal ------------------------------ */

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose?: () => void; // omit to make the modal non-dismissible
  size?: string; // e.g. "sm:max-w-2xl"
  z?: string;
  children: ReactNode;
}

/** Bottom sheet on phones, centred dialog from `sm` upwards. */
export function Modal({
  title,
  subtitle,
  onClose,
  size = "sm:max-w-2xl",
  z = "z-50",
  children,
}: ModalProps) {
  return (
    <div
      className={`fixed inset-0 ${z} flex items-end justify-center bg-gray-900/60 backdrop-blur-sm sm:items-center sm:p-4`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-card shadow-2xl sm:rounded-2xl ${size}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-foreground sm:text-lg">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground/80"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold text-foreground/80">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ErrorNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {text}
    </div>
  );
}
