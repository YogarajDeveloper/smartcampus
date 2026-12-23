import { useState } from "react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Field, Input, Select, StatusPill, Table, todayISO, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { attendanceApi } from "../../services/campusApi";

function validate(f) {
  const e = {};
  if (!f.type) e.type = "Choose LEAVE or OD";
  if (!f.fromDate) e.fromDate = "Required";
  if (!f.toDate) e.toDate = "Required";
  if (f.fromDate && f.toDate && f.toDate < f.fromDate) e.toDate = "Must be on or after the start date";
  if (f.fromDate && f.toDate && (new Date(f.toDate) - new Date(f.fromDate)) / 86400000 >= 30) e.toDate = "At most 30 days per request";
  if (!f.reason || f.reason.trim().length < 5) e.reason = "Give a reason (at least 5 characters)";
  return e;
}

export function LeavesPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState("");
  const leaves = useLoad(() => attendanceApi.leaves(status), [status]);
  const [form, setForm] = useState({ type: "LEAVE", fromDate: todayISO(), toDate: todayISO(), reason: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [remarks, setRemarks] = useState({});

  const apply = async () => {
    const v = validate(form);
    setErrors(v);
    setApiError(null);
    if (Object.keys(v).length) return;
    try {
      await attendanceApi.applyLeave(form);
      showToast("Request submitted", "success");
      setForm((f) => ({ ...f, reason: "" }));
      leaves.reload();
    } catch (err) {
      setApiError(err);
      setErrors(err.fieldErrors || {});
    }
  };

  const decide = async (id, approve) => {
    try {
      await (approve ? attendanceApi.approveLeave(id, remarks[id]) : attendanceApi.rejectLeave(id, remarks[id]));
      showToast(approve ? "Approved" : "Rejected", "success");
      leaves.reload();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Leave & On-Duty" description="Students apply; a faculty member teaching the class or the HOD decides. Approved OD turns recorded absences into OD." />
      {can("leave.apply") && (
        <Card title="Apply">
          <ErrorBox error={apiError} />
          <div className="grid gap-3 sm:grid-cols-5">
            <Field label="Type" error={errors.type}><Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} options={[{ value: "LEAVE", label: "Leave" }, { value: "OD", label: "On-Duty (OD)" }]} /></Field>
            <Field label="From" error={errors.fromDate}><Input type="date" value={form.fromDate} onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))} /></Field>
            <Field label="To" error={errors.toDate || errors.rangeValid || errors.spanValid}><Input type="date" value={form.toDate} onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))} /></Field>
            <Field label="Reason" error={errors.reason}><Input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></Field>
            <div className="flex items-end"><Button size="lg" onClick={apply}>Submit</Button></div>
          </div>
        </Card>
      )}
      <Card title="Requests" actions={<Select placeholder="All" value={status} onChange={(e) => setStatus(e.target.value)} options={["PENDING", "APPROVED", "REJECTED"].map((s) => ({ value: s, label: s }))} />}>
        <ErrorBox error={leaves.error} />
        <Table columns={[
          { key: "studentName", header: "Student", render: (l) => <div>{l.studentName}<div className="text-xs text-[var(--text-muted)]">{l.rollNo} · {l.classCode}</div></div> },
          { key: "type", header: "Type" }, { key: "fromDate", header: "Dates", render: (l) => `${l.fromDate} → ${l.toDate}` },
          { key: "reason", header: "Reason" }, { key: "status", header: "Status", render: (l) => <div><StatusPill status={l.status} />{l.remarks && <div className="text-xs text-[var(--text-muted)]">{l.remarks}</div>}</div> },
          {
            key: "x", header: "", render: (l) => can("leave.approve") && l.status === "PENDING" && (
              <div className="flex gap-1.5 items-center">
                <Input placeholder="Remarks" className="w-36 h-9" value={remarks[l.id] || ""} onChange={(e) => setRemarks((r) => ({ ...r, [l.id]: e.target.value }))} />
                <Button variant="success" onClick={() => decide(l.id, true)}>Approve</Button>
                <Button variant="danger" onClick={() => decide(l.id, false)}>Reject</Button>
              </div>
            ),
          },
        ]} rows={leaves.data} empty="No requests." />
      </Card>
    </div>
  );
}
