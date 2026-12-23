import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Field, Input, Pill, Select, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { download } from "../../services/apiClient";
import { reportApi, setupApi, usersApi } from "../../services/campusApi";

/** Attendance reports by student, subject, class, department or college; export to Excel/PDF. */
export function ReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [q, setQ] = useState({ type: "class", id: "", subjectId: "", from: "", to: "" });
  const [table, setTable] = useState(null);
  const [error, setError] = useState(null);
  const classes = useLoad(() => setupApi.classes(user?.departmentId || undefined).catch(() => []), []);
  const subjects = useLoad(() => setupApi.subjects(user?.departmentId || undefined).catch(() => []), []);
  const depts = useLoad(() => setupApi.departments().catch(() => []), []);
  const students = useLoad(() => (q.type === "student" && q.classId ? usersApi.students({ classId: q.classId }) : Promise.resolve([])), [q.type, q.classId]);

  const params = () => {
    const p = { type: q.type, from: q.from || undefined, to: q.to || undefined };
    if (q.type === "student") p.id = q.id;
    if (q.type === "class" || q.type === "subject") p.id = q.classId;
    if (q.type === "subject") p.subjectId = q.subjectId;
    if (q.type === "department") p.id = q.id;
    return p;
  };
  const run = async () => {
    setError(null);
    try {
      setTable(await reportApi.attendance(params()));
    } catch (err) {
      setError(err);
      setTable(null);
    }
  };
  const exportAs = (format) => download("/api/reports/attendance", { ...params(), format }, `report.${format}`).catch((e) => showToast(e.message, "error"));
  const set = (k) => (e) => setQ((x) => ({ ...x, [k]: e.target.value }));
  const cls = (classes.data || []).find((c) => String(c.id) === String(q.classId));

  return (
    <div className="space-y-5">
      <PageHeader title="Attendance Reports" description="Faculty see the classes they teach, HODs their department, Principal/Admin the whole college." />
      <Card>
        <div className="grid gap-3 sm:grid-cols-6">
          <Field label="Report"><Select value={q.type} onChange={(e) => { setQ((x) => ({ ...x, type: e.target.value, id: "" })); setTable(null); }}
            options={[{ value: "class", label: "Class" }, { value: "subject", label: "Subject (class)" }, { value: "student", label: "Student" }, { value: "department", label: "Department" }, { value: "college", label: "College" }]} /></Field>
          {["class", "subject", "student"].includes(q.type) && (
            <Field label="Class"><Select placeholder="Select" value={q.classId || ""} onChange={set("classId")} options={(classes.data || []).map((c) => ({ value: c.id, label: c.code }))} /></Field>
          )}
          {q.type === "subject" && (
            <Field label="Subject"><Select placeholder="Select" value={q.subjectId} onChange={set("subjectId")}
              options={(subjects.data || []).filter((s) => !cls || (s.departmentId === cls.departmentId && s.semester === cls.semester)).map((s) => ({ value: s.id, label: s.code }))} /></Field>
          )}
          {q.type === "student" && (
            <Field label="Student"><Select placeholder="Select" value={q.id} onChange={set("id")} options={(students.data || []).map((s) => ({ value: s.id, label: `${s.rollNo} · ${s.name}` }))} /></Field>
          )}
          {q.type === "department" && (
            <Field label="Department"><Select placeholder="Select" value={q.id} onChange={set("id")} options={(depts.data || []).map((d) => ({ value: d.id, label: d.code }))} /></Field>
          )}
          <Field label="From"><Input type="date" value={q.from} onChange={set("from")} /></Field>
          <Field label="To"><Input type="date" value={q.to} onChange={set("to")} /></Field>
        </div>
        <div className="flex gap-2 mt-4">
          <Button onClick={run}>View</Button>
          <Button variant="secondary" onClick={() => exportAs("xlsx")}><FileSpreadsheet className="w-4 h-4" />Excel</Button>
          <Button variant="secondary" onClick={() => exportAs("pdf")}><FileDown className="w-4 h-4" />PDF</Button>
        </div>
      </Card>
      <ErrorBox error={error} />
      {table && (
        <Card title={table.title} subtitle={table.subtitle}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[var(--card-border)]">{table.headers.map((h) => <th key={h} className="text-left px-3 py-2 text-xs text-[var(--text-secondary)]">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-[var(--card-border)]">
                {table.rows.map((r, i) => (
                  <tr key={i}>{r.map((v, j) => <td key={j} className="px-3 py-2">{v === "SHORTAGE" ? <Pill tone="red">SHORTAGE</Pill> : v === "OK" ? <Pill tone="green">OK</Pill> : String(v)}</td>)}</tr>
                ))}
              </tbody>
            </table>
            {table.rows.length === 0 && <p className="text-sm text-[var(--text-muted)] py-4">No data.</p>}
          </div>
        </Card>
      )}
    </div>
  );
}
