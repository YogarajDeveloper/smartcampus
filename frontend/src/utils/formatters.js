export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount ?? 0));
}
export function formatDate(isoDate) {
  if (!isoDate) return "\u2014";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}
export function exportToCSV(filename, rows, columns) {
  if (!rows?.length) return;
  const cols = columns ?? Object.keys(rows[0] ?? {}).map((key) => ({
    key,
    label: key
  }));
  const escapeCell = (val) => {
    const str = Array.isArray(val) ? val.join("; ") : String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = cols.map((c) => escapeCell(c?.label ?? "")).join(",");
  const body = rows.map((row) => cols.map((c) => escapeCell(row?.[c?.key])).join(",")).join("\n");
  const safeName = filename || "export";
  const blob = new Blob([`${header}
${body}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", safeName.endsWith(".csv") ? safeName : `${safeName}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
export function hexToRgba(hex, alpha) {
  const clean = (hex ?? "").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(57, 120, 232, ${alpha ?? 1})`;
  const r = num >> 16 & 255;
  const g = num >> 8 & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha ?? 1})`;
}
export function adjustHexBrightness(hex, amount) {
  const clean = (hex ?? "").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex ?? "#3978E8";
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((num >> 16 & 255) + amount);
  const g = clamp((num >> 8 & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
export function computeGrade(total) {
  if (total >= 90) return { grade: "O", resultStatus: "Pass" };
  if (total >= 80) return { grade: "A+", resultStatus: "Pass" };
  if (total >= 70) return { grade: "A", resultStatus: "Pass" };
  if (total >= 60) return { grade: "B+", resultStatus: "Pass" };
  if (total >= 50) return { grade: "B", resultStatus: "Pass" };
  if (total >= 40) return { grade: "C", resultStatus: "Pass" };
  return { grade: "F", resultStatus: "Fail" };
}
