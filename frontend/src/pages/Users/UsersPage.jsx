import { useMemo, useState } from "react";
import { KeyRound, Power, Send, Upload, UserPlus } from "lucide-react";
import { FormModal } from "../../components/common/Overlays";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Field, Input, Select, StatusPill, Table, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { setupApi, usersApi } from "../../services/campusApi";

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Client-side checks mirror the backend rules so users get instant feedback; the server re-validates. */
function validate(f) {
  const e = {};
  if (!f.name || f.name.trim().length < 2) e.name = "Full name must be at least 2 characters";
  else if (!/^[\p{L} .'-]+$/u.test(f.name.trim())) e.name = "Letters, spaces, dots, apostrophes and hyphens only";
  if (!EMAIL.test(f.email || "")) e.email = "Enter a valid email address";
  if (f.phone && !/^[+0-9\-\s()]{7,20}$/.test(f.phone)) e.phone = "7 to 20 digits";
  if (f.password && !STRONG.test(f.password)) e.password = "8+ chars with upper, lower and a digit (or leave empty to send an invite)";
  if (!f.role) e.role = "Choose a role";
  if (f.role === "STUDENT") {
    if (!f.classId) e.classId = "Class is required";
    if (!f.rollNo) e.rollNo = "Roll number is required";
    if (!f.regNo) e.regNo = "Register number is required";
    if (!f.admissionYear || f.admissionYear < 2000) e.admissionYear = "Valid admission year required";
  } else if (f.role === "PARENT") {
    if (!f.studentId) e.studentId = "Pick the student to link";
  } else if (f.role === "HOD" || f.role === "FACULTY") {
    if (!f.departmentId) e.departmentId = "Department is required";
    if (!f.employeeId) e.employeeId = "Employee ID is required";
  }
  return e;
}

const EMPTY = { name: "", email: "", phone: "", password: "", role: "", departmentId: "", employeeId: "", designation: "", rollNo: "", regNo: "", classId: "", admissionYear: new Date().getFullYear(), studentId: "" };

export function UsersPage() {
  const { can, user } = useAuth();
  const { showToast } = useToast();
  const [filters, setFilters] = useState({ role: "", q: "", status: "" });
  const users = useLoad(() => usersApi.list(filters), [filters.role, filters.status]);
  const roles = useLoad(() => usersApi.creatableRoles(), []);
  const depts = useLoad(() => setupApi.departments(), []);
  const classes = useLoad(() => setupApi.classes(), []);
  const students = useLoad(() => (can("user.view") ? usersApi.students({ departmentId: user?.departmentId || undefined }) : Promise.resolve([])), []);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const rows = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return (users.data || []).filter((u) => !q || `${u.name} ${u.email} ${u.rollNo || ""} ${u.employeeId || ""}`.toLowerCase().includes(q));
  }, [users.data, filters.q]);

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    setApiError(null);
    if (Object.keys(v).length) return;
    setSaving(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, val]) => val !== "" && val !== null));
      ["departmentId", "classId", "studentId", "admissionYear"].forEach((k) => payload[k] && (payload[k] = Number(payload[k])));
      const created = await usersApi.create(payload);
      setResult(created);
      showToast("User created", "success", created.activationLink ? "Activation link generated" : created.email);
      setForm(EMPTY);
      setOpen(false);
      users.reload();
    } catch (err) {
      setApiError(err);
      setErrors(err.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const act = async (fn, msg) => {
    try {
      const r = await fn();
      showToast(msg, "success", r?.temporaryPassword ? `Temporary password: ${r.temporaryPassword}` : undefined);
      if (r?.temporaryPassword || r?.activationLink) setResult(r);
      users.reload();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const roleOptions = (roles.data || []).map((r) => ({ value: r.name, label: r.displayName }));
  const deptOptions = (depts.data || []).map((d) => ({ value: d.id, label: `${d.code} · ${d.name}` }));
  const classOptions = (classes.data || []).map((c) => ({ value: c.id, label: `${c.code} (sem ${c.semester})` }));

  return (
    <div>
      <PageHeader
        title="User Management"
        description="Create accounts by role, bulk-import from CSV, activate/deactivate and reset passwords."
        actions={
          <>
            {can("user.import") && <Button variant="secondary" onClick={() => setImportOpen(true)}><Upload className="w-4 h-4" />Import CSV</Button>}
            {roleOptions.length > 0 && <Button onClick={() => { setOpen(true); setErrors({}); setApiError(null); }}><UserPlus className="w-4 h-4" />Add user</Button>}
          </>
        }
      />
      {result && (result.activationLink || result.temporaryPassword) && (
        <Card className="mb-4" title="Share with the user" actions={<Button variant="secondary" onClick={() => setResult(null)}>Dismiss</Button>}>
          {result.activationLink && <p className="text-sm break-all">Activation link: <code>{result.activationLink}</code></p>}
          {result.temporaryPassword && <p className="text-sm">Temporary password: <code>{result.temporaryPassword}</code></p>}
        </Card>
      )}
      <Card>
        <div className="grid gap-3 sm:grid-cols-4 mb-4">
          <Input placeholder="Search name, email, roll no…" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
          <Select placeholder="All roles" value={filters.role} onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
            options={["PRINCIPAL", "ADMIN", "HOD", "FACULTY", "STUDENT", "PARENT"].map((r) => ({ value: r, label: r }))} />
          <Select placeholder="All statuses" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            options={["ACTIVE", "INACTIVE", "PENDING_ACTIVATION"].map((r) => ({ value: r, label: r.replace("_", " ") }))} />
        </div>
        <ErrorBox error={users.error} />
        <Table
          columns={[
            { key: "name", header: "Name", render: (u) => <div><div className="font-medium">{u.name}</div><div className="text-xs text-[var(--text-muted)]">{u.email}</div></div> },
            { key: "role", header: "Role", render: (u) => u.roleDisplayName },
            { key: "departmentCode", header: "Dept / Class", render: (u) => u.classCode || u.departmentCode || "—" },
            { key: "id2", header: "ID", render: (u) => u.rollNo || u.employeeId || "—" },
            { key: "status", header: "Status", render: (u) => <StatusPill status={u.status} /> },
            {
              key: "actions", header: "", render: (u) => (
                <div className="flex gap-1.5 justify-end">
                  {can("user.update") && u.status !== "PENDING_ACTIVATION" && u.id !== user?.id && (
                    <Button variant="secondary" title={u.status === "ACTIVE" ? "Deactivate" : "Activate"}
                      onClick={() => act(() => usersApi.setStatus(u.id, u.status !== "ACTIVE"), u.status === "ACTIVE" ? "Deactivated" : "Activated")}>
                      <Power className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  {can("user.update") && u.status === "PENDING_ACTIVATION" && (
                    <Button variant="secondary" title="Resend activation" onClick={() => act(() => usersApi.resendInvite(u.id), "Activation link regenerated")}><Send className="w-3.5 h-3.5" /></Button>
                  )}
                  {can("user.reset_password") && u.id !== user?.id && (
                    <Button variant="secondary" title="Reset password" onClick={() => act(() => usersApi.resetPassword(u.id), "Password reset")}><KeyRound className="w-3.5 h-3.5" /></Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={rows}
          empty={users.loading ? "Loading…" : "No users match."}
        />
      </Card>

      <FormModal open={open} title="Add user" subtitle="Leave the password empty to email an activation link instead." onClose={() => setOpen(false)}>
        <form onSubmit={submit} noValidate>
          <ErrorBox error={apiError} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role" required error={errors.role}><Select placeholder="Select role" value={form.role} onChange={set("role")} options={roleOptions} error={errors.role} /></Field>
            <Field label="Full name" required error={errors.name}><Input value={form.name} onChange={set("name")} error={errors.name} /></Field>
            <Field label="Email" required error={errors.email}><Input type="email" value={form.email} onChange={set("email")} error={errors.email} /></Field>
            <Field label="Phone" error={errors.phone}><Input value={form.phone} onChange={set("phone")} error={errors.phone} /></Field>
            <Field label="Password" error={errors.password} hint="Optional"><Input type="password" value={form.password} onChange={set("password")} error={errors.password} /></Field>
            {(form.role === "HOD" || form.role === "FACULTY") && (
              <>
                <Field label="Department" required error={errors.departmentId}><Select placeholder="Select" value={form.departmentId} onChange={set("departmentId")} options={deptOptions} error={errors.departmentId} /></Field>
                <Field label="Employee ID" required error={errors.employeeId}><Input value={form.employeeId} onChange={set("employeeId")} error={errors.employeeId} /></Field>
                <Field label="Designation" error={errors.designation}><Input value={form.designation} onChange={set("designation")} /></Field>
              </>
            )}
            {form.role === "STUDENT" && (
              <>
                <Field label="Class" required error={errors.classId}><Select placeholder="Select" value={form.classId} onChange={set("classId")} options={classOptions} error={errors.classId} /></Field>
                <Field label="Roll no" required error={errors.rollNo}><Input value={form.rollNo} onChange={set("rollNo")} error={errors.rollNo} /></Field>
                <Field label="Register no" required error={errors.regNo}><Input value={form.regNo} onChange={set("regNo")} error={errors.regNo} /></Field>
                <Field label="Admission year" required error={errors.admissionYear}><Input type="number" value={form.admissionYear} onChange={set("admissionYear")} error={errors.admissionYear} /></Field>
              </>
            )}
            {form.role === "PARENT" && (
              <Field label="Student" required error={errors.studentId}>
                <Select placeholder="Select student" value={form.studentId} onChange={set("studentId")} error={errors.studentId}
                  options={(students.data || []).filter((s) => !s.parentName).map((s) => ({ value: s.id, label: `${s.rollNo} · ${s.name} (${s.classCode})` }))} />
              </Field>
            )}
          </div>
          <div className="flex justify-end gap-2 mt-5">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create</Button>
          </div>
        </form>
      </FormModal>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} classOptions={classOptions} deptOptions={deptOptions}
        onDone={() => { users.reload(); setImportOpen(false); }} />
    </div>
  );
}

function ImportModal({ open, onClose, classOptions, deptOptions, onDone }) {
  const { showToast } = useToast();
  const [role, setRole] = useState("STUDENT");
  const [classId, setClassId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const header = role === "STUDENT"
    ? "name,email,roll_no,reg_no,admission_year,phone,password"
    : "name,email,employee_id,designation,phone,joining_date,password";

  const submit = async () => {
    setError(null);
    if (!file) return setError({ message: "Choose a .csv file" });
    if (role === "STUDENT" && !classId) return setError({ message: "Choose the class these students belong to" });
    setBusy(true);
    try {
      const r = await usersApi.importCsv(role, file, { classId, departmentId });
      showToast(`Imported ${r.created} account(s)`, "success");
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal open={open} title="Bulk import from CSV" subtitle="All-or-nothing: any invalid row rejects the file and lists every problem." onClose={onClose}>
      <ErrorBox error={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Account type"><Select value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: "STUDENT", label: "Students" }, { value: "FACULTY", label: "Faculty" }]} /></Field>
        {role === "STUDENT"
          ? <Field label="Class" required><Select placeholder="Select class" value={classId} onChange={(e) => setClassId(e.target.value)} options={classOptions} /></Field>
          : <Field label="Department" hint="HODs default to their own"><Select placeholder="My department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} options={deptOptions} /></Field>}
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-3">Header row (password optional; without it an activation link is generated):</p>
      <code className="block text-xs bg-[var(--canvas-bg)] rounded-lg p-2 mt-1 break-all">{header}</code>
      <input type="file" accept=".csv" className="mt-3 text-sm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={busy}>Import</Button>
      </div>
    </FormModal>
  );
}
