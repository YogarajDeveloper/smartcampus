import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { CommonInput, CommonSelect } from "./FormControls";

export function SearchBar({
  value = "",
  onChange,
  placeholder = "Search records...",
  className = ""
}) {
  return (
    <div className={`flex-1 min-w-[220px] ${className}`}>
      <CommonInput
        type="text"
        size="sm"
        value={value ?? ""}
        onChange={(e) => onChange?.(e?.target?.value ?? "")}
        placeholder={placeholder}
        leftIcon={<Search className="w-4 h-4" />}
        rightElement={
          value ? (
            <button
              type="button"
              onClick={() => onChange?.("")}
              aria-label="Clear search"
              className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null
        }
      />
    </div>
  );
}

export function FilterDropdown({ label, value = "", options = [], onChange, className = "w-full sm:w-48" }) {
  return (
    <CommonSelect
      size="sm"
      value={value ?? ""}
      onChange={(val) => onChange?.(val)}
      options={options ?? []}
      allOptionLabel={`All ${label ?? ""}`}
      className={className}
    />
  );
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
    if (totalPages <= 5) return idx + 1;
    if (page <= 3) return idx + 1;
    if (page >= totalPages - 2) return totalPages - 4 + idx;
    return page - 2 + idx;
  });

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-[var(--card-border)] bg-[var(--canvas-bg)]/45 text-xs text-[var(--text-muted)]">
      <div className="flex flex-wrap items-center gap-3">
        <p className="tabular-nums">
          Showing <span className="font-semibold text-[var(--text-primary)]">{start}–{end}</span> of{" "}
          <span className="font-semibold text-[var(--text-primary)]">{totalItems}</span> records
        </p>
        {onPageSizeChange && (
          <div className="flex items-center gap-2 pl-3 border-l border-[var(--card-border)]">
            <span>Rows:</span>
            <CommonSelect
              size="sm"
              value={pageSize}
              onChange={(val) => onPageSizeChange(Number(val))}
              options={[5, 8, 15, 25].map((n) => ({ value: n, label: String(n) }))}
              className="w-20"
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>

        {pageNumbers.map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange(num)}
            className={`min-w-[30px] h-[30px] px-2 rounded-full text-xs font-semibold tabular-nums transition-all cursor-pointer ${
              num === page
                ? "bg-[var(--accent)] text-white shadow-sm"
                : "bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            }`}
          >
            {num}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
