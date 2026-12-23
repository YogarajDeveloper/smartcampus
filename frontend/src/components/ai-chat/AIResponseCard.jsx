import { Link } from "react-router-dom";
import { ArrowRight, XCircle } from "lucide-react";
import { StatusPill } from "../common/ui";

const MAX_ROWS = 50;

/** Renders the data part of an assistant reply (the text itself is rendered by ChatMessage). */
export function AIResponseCard({ message }) {
  const { blockType, data } = message;

  if (blockType === "table" && data?.rows) {
    const rows = data.rows.slice(0, MAX_ROWS);
    return (
      <div className="mt-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[var(--canvas-bg)] border-b border-[var(--card-border)] text-[var(--text-muted)]">
                {data.columns.map((c) => <th key={c.key} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">{c.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)]">
              {rows.map((r, i) => (
                <tr key={r.id ?? i} className="hover:bg-[var(--canvas-bg)]/50">
                  {data.columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-3.5 py-2.5 ${c.mono ? "font-mono font-semibold text-[var(--accent)]" : c.strong ? "font-semibold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}
                    >
                      {c.status ? <StatusPill status={r[c.key]} /> : r[c.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.rows.length > MAX_ROWS && (
          <p className="px-3.5 py-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--card-border)]">
            Showing the first {MAX_ROWS} of {data.rows.length}. Open the page for the full list.
          </p>
        )}
      </div>
    );
  }

  if (blockType === "departments-list" && Array.isArray(data)) {
    return (
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {data.map((d) => (
          <div key={d.id} className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">{d.name}</span>
              <span className="font-mono text-[11px] font-semibold text-[var(--accent)]">{d.code}</span>
            </div>
            <p className={`text-[11px] mt-1 ${d.hodName ? "text-[var(--text-muted)]" : "text-amber-600"}`}>HOD: {d.hodName || "not assigned"}</p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
              {d.studentCount} students · {d.facultyCount} faculty
            </p>
          </div>
        ))}
      </div>
    );
  }

  if (blockType === "summary-cards" && data) {
    return (
      <div className="mt-3 space-y-3">
        {data.cards?.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {data.cards.map((c) => (
              <div key={c.label} className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)]">
                <p className="text-[11px] text-[var(--text-muted)] truncate">{c.label}</p>
                <p className="text-base font-bold text-[var(--text-primary)] tabular-nums mt-0.5">{c.value}</p>
                {c.sub && <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{c.sub}</p>}
              </div>
            ))}
          </div>
        )}
        {data.rows?.length > 0 && (
          <div className="rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] divide-y divide-[var(--card-border)]">
            {data.rows.map((r, i) => (
              <div key={i} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--text-primary)] truncate">{r.title}</p>
                  <p className="text-[var(--text-muted)] truncate">{r.meta}</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">{r.value}</span>
                  {r.status && <StatusPill status={r.status} />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (blockType === "links" && Array.isArray(data)) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {data.map((l) => (
          <Link
            key={l.label}
            to={l.to}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            title={l.hint}
          >
            {l.label}
            {l.hint && <span className="font-normal text-[var(--text-muted)]">· {l.hint}</span>}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ))}
      </div>
    );
  }

  if (blockType === "error") {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs font-medium text-rose-600 dark:text-rose-400">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>Nothing was changed.</span>
      </div>
    );
  }
  return null;
}
