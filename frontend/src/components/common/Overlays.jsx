import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

import { useToast } from "../../context/ToastContext";

export function FormModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = "max-w-2xl"
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
    onClick={onClose}
  >
    <div
      className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--card-border)]">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{title}</h2>
          {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--canvas-bg)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="px-6 py-5 overflow-y-auto">{children}</div>
    </div>
  </div>;
}
export function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm Delete",
  destructive = true,
  onCancel,
  onConfirm
}) {
  if (!open) return null;
  return <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
    onClick={onCancel}
  >
    <div
      className="w-full max-w-md bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl p-6"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${destructive ? "bg-rose-500/10 text-rose-600 dark:text-rose-400" : "bg-[var(--accent-soft)] text-[var(--accent)]"}`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
          <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">{message}</p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2.5 mt-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium rounded-xl border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-4 py-2 text-sm font-medium rounded-xl text-white transition-colors ${destructive ? "bg-rose-600 hover:bg-rose-700" : "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"}`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>;
}
export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (!toasts.length) return null;
  return <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
    {toasts.map((t) => <div
      key={t.id}
      className="pointer-events-auto flex items-start gap-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-lg px-4 py-3"
    >
      <div className="mt-0.5 shrink-0">
        {t.variant === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
        {t.variant === "error" && <XCircle className="w-4 h-4 text-rose-500" />}
        {t.variant === "warning" && <AlertTriangle className="w-4 h-4 text-amber-500" />}
        {t.variant === "info" && <Info className="w-4 h-4 text-[var(--accent)]" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--text-primary)]">{t.title}</p>
        {t.description && <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => dismissToast(t.id)}
        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5"
      >
        <X className="w-4 h-4" />
      </button>
    </div>)}
  </div>;
}
