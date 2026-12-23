import { Children, cloneElement, isValidElement, useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { CommonInput, CommonSelect } from "./FormControls";

/** Small, consistent building blocks for the API-driven pages (use the theme CSS variables). */

export function Card({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            {title && <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>}
            {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const BTN = {
  primary: "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white border-transparent",
  secondary: "bg-transparent text-[var(--text-secondary)] border-[var(--card-border)] hover:bg-[var(--canvas-bg)]",
  danger: "bg-rose-600 hover:bg-rose-700 text-white border-transparent",
  success: "bg-emerald-600 hover:bg-emerald-700 text-white border-transparent",
};

const BTN_SIZE = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-sm" };

/** Pill button. size="lg" matches the height of a form field, for buttons sitting in a field row. */
export function Button({ variant = "primary", size = "md", loading = false, className = "", children, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={loading || rest.disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-full border transition-colors cursor-pointer ${BTN_SIZE[size] || BTN_SIZE.md} disabled:opacity-50 disabled:cursor-not-allowed ${BTN[variant]} ${className}`}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

/**
 * Form fields. Every page uses these, and they render the common pill design
 * (CommonInput / CommonSelect): rounded border, label floating inside, red * for required.
 *
 *   <Field label="Name" required error={err}><Input value onChange /></Field>
 *   <Field label="Class"><Select options={[{ value, label }]} placeholder="Select" value onChange /></Field>
 *
 * Field hands its label, required flag and error to the Input/Select inside it, so the label sits in the pill.
 * onChange keeps the native shape: handlers read e.target.value (always a string).
 */
export function Field({ label, error, required, children, hint }) {
  const child = Children.only(children);
  if (isValidElement(child) && (child.type === Input || child.type === Select)) {
    return (
      <div className="block">
        {cloneElement(child, { label, required, error: error || child.props.error, size: child.props.size || "md" })}
        {hint && !error && <span className="block px-4 text-[11px] text-[var(--text-muted)] mt-1">{hint}</span>}
      </div>
    );
  }
  // Anything else (checkbox list, file input...) keeps a plain label above it.
  return (
    <div className="block">
      {label && (
        <span className="block px-1 text-xs font-semibold text-[var(--text-secondary)] mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="block text-[11px] text-[var(--text-muted)] mt-1">{hint}</span>}
      {error && <span className="block text-[11px] text-rose-600 mt-1">{error}</span>}
    </div>
  );
}

/** Pill text/date/number input. Standalone (outside Field) it is compact. */
export function Input({ error, size = "sm", ...rest }) {
  return <CommonInput size={size} error={typeof error === "string" ? error : undefined} {...rest} />;
}

/**
 * Pill dropdown with the rounded option menu.
 * - placeholder adds an empty choice ("Select class", "All statuses"), so the value can be cleared again.
 * - With a label and no value, the label shows inside the pill; once chosen it floats onto the border.
 */
export function Select({ options = [], placeholder, error, size = "sm", label, required, value, onChange, name, disabled, className = "" }) {
  const opts = [
    ...(placeholder !== undefined ? [{ value: "", label: placeholder }] : []),
    ...options.map((o) => ({ value: o.value, label: o.label }))
  ];
  return (
    <CommonSelect
      label={label}
      required={required}
      placeholder={label ? undefined : placeholder}
      value={value ?? ""}
      options={opts}
      size={size}
      disabled={disabled}
      className={className}
      error={typeof error === "string" ? error : undefined}
      onChange={(v) => onChange?.({ target: { value: v === null || v === undefined ? "" : String(v), name } })}
    />
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] mb-5 w-fit">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-3.5 py-1.5 rounded-xl text-sm font-medium transition-colors ${
            active === t.id ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)]"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Shows an ApiError: message, per-field errors and row/grid details. */
export function ErrorBox({ error }) {
  if (!error) return null;
  const fields = Object.entries(error.fieldErrors || {});
  const details = error.details || [];
  return (
    <div className="rounded-xl border border-rose-300/60 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm p-3 mb-4">
      <div className="flex items-start gap-2 font-semibold">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>{error.message}</span>
      </div>
      {fields.length > 0 && (
        <ul className="mt-1.5 ml-6 list-disc text-xs space-y-0.5">
          {fields.map(([k, v]) => (
            <li key={k}>
              <b>{k}</b>: {v}
            </li>
          ))}
        </ul>
      )}
      {details.length > 0 && (
        <ul className="mt-1.5 ml-6 list-disc text-xs space-y-0.5 max-h-48 overflow-y-auto">
          {details.map((d, i) => (
            <li key={i}>
              {typeof d === "string"
                ? d
                : d.row
                ? `Row ${d.row}: ${(d.errors || []).join("; ")}`
                : `${d.day ? d.day.slice(0, 3) : ""}${d.slotNo ? " P" + d.slotNo : ""} ${d.type ? "[" + d.type + "] " : ""}${d.message || JSON.stringify(d)}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Pill({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    red: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

export const STATUS_TONE = {
  ACTIVE: "green", APPROVED: "green", PRESENT: "green", OPEN: "blue", SUBMITTED: "amber", PENDING: "amber",
  PENDING_ACTIVATION: "amber", LATE: "amber", OD: "blue", DRAFT: "slate", LOCKED: "slate", INACTIVE: "slate",
  REJECTED: "red", ABSENT: "red",
};

export function StatusPill({ status }) {
  return <Pill tone={STATUS_TONE[status] || "slate"}>{String(status || "").replaceAll("_", " ")}</Pill>;
}

export function Empty({ children }) {
  return <p className="text-sm text-[var(--text-muted)] py-6 text-center">{children}</p>;
}

export function Table({ columns, rows, empty = "Nothing here yet." }) {
  if (!rows?.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-[var(--text-secondary)] border-b border-[var(--card-border)]">
            {columns.map((c) => (
              <th key={c.key} className={`px-3 py-2 font-semibold whitespace-nowrap ${c.align === "right" ? "text-right" : ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--card-border)]">
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className="hover:bg-[var(--accent-soft)]/30">
              {columns.map((c) => (
                <td key={c.key} className={`px-3 py-2 text-[var(--text-primary)] ${c.align === "right" ? "text-right tabular-nums" : ""}`}>
                  {c.render ? c.render(r) : r[c.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Load data from an async function; returns {data, error, loading, reload}. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      setState({ data: await fn(), error: null, loading: false });
    } catch (error) {
      setState({ data: null, error, loading: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
}

export const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const pctTone = (p, threshold = 75) => (p >= threshold ? "green" : p >= threshold - 10 ? "amber" : "red");
