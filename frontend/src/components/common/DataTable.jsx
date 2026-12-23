import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { Pagination } from "./TableControls";
export function DataTable({
  data = [],
  columns = [],
  pageSize: initialPageSize = 8,
  emptyTitle = "No matching records found",
  emptyDescription = "Try adjusting your search or filter criteria, or add a new record.",
  emptyAction,
  loading = false
}) {
  const { prefs } = useTheme();
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const safeData = Array.isArray(data) ? data : [];
  const safeColumns = Array.isArray(columns) ? columns : [];
  const sorted = useMemo(() => {
    if (!sortKey) return safeData;
    const col = safeColumns.find((c) => c?.key === sortKey);
    return [...safeData].sort((a, b) => {
      const aVal = col?.sortValue ? col.sortValue(a) : a?.[sortKey] ?? "";
      const bVal = col?.sortValue ? col.sortValue(b) : b?.[sortKey] ?? "";
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      }
      return sortDir === "asc" ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal));
    });
  }, [safeData, sortKey, sortDir, safeColumns]);
  const totalPages = Math.max(1, Math.ceil((sorted?.length ?? 0) / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  };
  const cellPad = prefs?.density === "compact" ? "px-4 py-2.5" : "px-5 py-4";
  if (loading) {
    return <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 space-y-3 shadow-[0_2px_12px_-3px_rgba(15,23,42,0.06)]">
        {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-11 rounded-xl bg-slate-200/60 dark:bg-slate-800 animate-pulse" />)}
      </div>;
  }
  return <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl overflow-hidden shadow-[0_4px_20px_-6px_rgba(15,23,42,0.07)] dark:shadow-none">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr
    className="border-b border-[var(--card-border)]"
    style={{
      background: "linear-gradient(180deg, var(--canvas-bg) 0%, color-mix(in srgb, var(--canvas-bg) 72%, var(--card-bg)) 100%)"
    }}
  >
              {safeColumns.map((col, colIdx) => <th
    key={col?.key ?? colIdx}
    className={`${colIdx === 0 ? "pl-5 pr-4" : colIdx === safeColumns.length - 1 ? "pl-4 pr-5" : "px-4"} py-3.5 text-[12px] font-semibold tracking-wide text-[var(--text-secondary)] whitespace-nowrap ${col?.align === "right" ? "text-right" : col?.align === "center" ? "text-center" : "text-left"}`}
  >
                  {col?.sortable ? <button
    type="button"
    onClick={() => handleSort(col?.key)}
    className={`inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-lg transition-colors ${sortKey === col?.key ? "text-[var(--accent)] bg-[var(--accent-soft)]" : "hover:text-[var(--text-primary)] hover:bg-[var(--card-bg)]"}`}
  >
                      <span>{col?.header}</span>
                      {sortKey === col?.key ? sortDir === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-[var(--accent)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--accent)]" /> : <ArrowUpDown className="w-3.5 h-3.5 opacity-45" />}
                    </button> : col?.header}
                </th>)}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--card-border)]/80 text-sm">
            {paginated.length === 0 ? <tr>
                <td colSpan={Math.max(1, safeColumns.length)} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center max-w-sm mx-auto">
                    <div
    className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
  >
                      <Inbox className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{emptyTitle}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{emptyDescription}</p>
                    {emptyAction && <div className="mt-4">{emptyAction}</div>}
                  </div>
                </td>
              </tr> : paginated.map((row, rowIdx) => <tr
    key={row?.id ?? rowIdx}
    className="group even:bg-[var(--canvas-bg)]/35 hover:bg-[var(--accent-soft)]/35 transition-colors duration-150"
  >
                  {safeColumns.map((col, colIdx) => <td
    key={col?.key ?? colIdx}
    className={`${cellPad} ${colIdx === 0 ? "group-hover:shadow-[inset_3px_0_0_var(--accent)] transition-shadow" : ""} text-[var(--text-primary)] ${col?.align === "right" ? "text-right tabular-nums" : col?.align === "center" ? "text-center" : "text-left"}`}
  >
                      {col?.render ? col.render(row) : String(row?.[col?.key] ?? "\u2014")}
                    </td>)}
                </tr>)}
          </tbody>
        </table>
      </div>

      <Pagination
    page={safePage}
    totalPages={totalPages}
    totalItems={sorted.length}
    pageSize={pageSize}
    onPageChange={setPage}
    onPageSizeChange={(size) => {
      setPageSize(size);
      setPage(1);
    }}
  />
    </div>;
}
