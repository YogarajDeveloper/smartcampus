import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  XCircle
} from "lucide-react";
const STATUS_STYLES = {
  Active: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Approved: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Paid: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Present: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Pass: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Cleared: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Available: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Completed: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Income: { text: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-600/20 dark:ring-emerald-400/25", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  Graduated: { text: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 dark:bg-blue-500/15", ring: "ring-blue-600/20 dark:ring-blue-400/25", icon: <Info className="w-3.5 h-3.5" /> },
  Applied: { text: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 dark:bg-blue-500/15", ring: "ring-blue-600/20 dark:ring-blue-400/25", icon: <Info className="w-3.5 h-3.5" /> },
  Scheduled: { text: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 dark:bg-blue-500/15", ring: "ring-blue-600/20 dark:ring-blue-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Upcoming: { text: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 dark:bg-blue-500/15", ring: "ring-blue-600/20 dark:ring-blue-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Ongoing: { text: "text-indigo-700 dark:text-indigo-300", bg: "bg-indigo-50 dark:bg-indigo-500/15", ring: "ring-indigo-600/20 dark:ring-indigo-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  "In Progress": { text: "text-indigo-700 dark:text-indigo-300", bg: "bg-indigo-50 dark:bg-indigo-500/15", ring: "ring-indigo-600/20 dark:ring-indigo-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Issued: { text: "text-indigo-700 dark:text-indigo-300", bg: "bg-indigo-50 dark:bg-indigo-500/15", ring: "ring-indigo-600/20 dark:ring-indigo-400/25", icon: <Info className="w-3.5 h-3.5" /> },
  "Under Review": { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Partial: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Pending: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Late: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  "On Leave": { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Maintenance: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <AlertCircle className="w-3.5 h-3.5" /> },
  Postponed: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <Clock className="w-3.5 h-3.5" /> },
  Important: { text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-50 dark:bg-amber-500/15", ring: "ring-amber-600/20 dark:ring-amber-400/25", icon: <AlertCircle className="w-3.5 h-3.5" /> },
  Full: { text: "text-slate-600 dark:text-slate-300", bg: "bg-slate-100 dark:bg-slate-500/15", ring: "ring-slate-500/20", icon: <Info className="w-3.5 h-3.5" /> },
  Normal: { text: "text-slate-600 dark:text-slate-300", bg: "bg-slate-100 dark:bg-slate-500/15", ring: "ring-slate-500/20", icon: <Info className="w-3.5 h-3.5" /> },
  Inactive: { text: "text-slate-600 dark:text-slate-400", bg: "bg-slate-100 dark:bg-slate-500/15", ring: "ring-slate-500/20", icon: <XCircle className="w-3.5 h-3.5" /> },
  Archived: { text: "text-slate-600 dark:text-slate-400", bg: "bg-slate-100 dark:bg-slate-500/15", ring: "ring-slate-500/20", icon: <Info className="w-3.5 h-3.5" /> },
  Rejected: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <XCircle className="w-3.5 h-3.5" /> },
  Absent: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <XCircle className="w-3.5 h-3.5" /> },
  Overdue: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <AlertCircle className="w-3.5 h-3.5" /> },
  Suspended: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <XCircle className="w-3.5 h-3.5" /> },
  Fail: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <XCircle className="w-3.5 h-3.5" /> },
  Urgent: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <AlertCircle className="w-3.5 h-3.5" /> },
  Expense: { text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-600/20 dark:ring-rose-400/25", icon: <AlertCircle className="w-3.5 h-3.5" /> }
};
export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] ?? {
    text: "text-slate-700 dark:text-slate-300",
    bg: "bg-slate-100 dark:bg-slate-500/15",
    ring: "ring-slate-500/20",
    icon: <Info className="w-3.5 h-3.5" />
  };
  return <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${style.bg} ${style.text} ${style.ring}`}
  >
      {style.icon}
      <span>{status}</span>
    </span>;
}
