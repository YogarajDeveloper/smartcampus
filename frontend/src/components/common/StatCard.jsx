import { ArrowDownRight, ArrowUpRight } from "lucide-react";
export function PageHeader({ title, description, actions }) {
  return <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>;
}
export function StatCard({
  title,
  value,
  subtitle,
  change,
  trend = "up",
  icon
}) {
  return <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 transition-colors hover:border-[var(--accent-ring)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
  >
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--text-secondary)] truncate">{title}</p>
            {subtitle && <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </span>
        {change && <span
    className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums whitespace-nowrap ${trend === "up" ? "text-emerald-600 dark:text-emerald-400" : trend === "down" ? "text-rose-600 dark:text-rose-400" : "text-[var(--text-muted)]"}`}
  >
            {trend === "up" && <ArrowUpRight className="w-3.5 h-3.5" />}
            {trend === "down" && <ArrowDownRight className="w-3.5 h-3.5" />}
            {change}
          </span>}
      </div>
    </div>;
}
