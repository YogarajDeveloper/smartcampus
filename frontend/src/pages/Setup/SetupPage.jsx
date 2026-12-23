import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Field, Input, Pill, Select, Table, Tabs, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { setupApi, usersApi } from "../../services/campusApi";

/** Generic "add" form: validates locally, posts, shows server field errors. */
function useForm(initial, validate, submitFn, onDone) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const submit = async (e) => {
    e?.preventDefault();
    const v = validate(values);
    setErrors(v);
    setApiError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await submitFn(values);
      showToast("Saved", "success");
      setValues(initial);
      onDone?.();
    } catch (err) {
      setApiError(err);
      setErrors(err.fieldErrors || {});
    } finally {
      setBusy(false);
    }
  };
  return { values, errors, apiError, busy, set, submit };
}

function useDelete(fn, reload) {
  const { showToast } = useToast();
  return async (id, label) => {
    if (!window.confirm(`Delete ${label}?`)) return;
    try {
      await fn(id);
      showToast("Deleted", "success");
      reload();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

const upper = (f, k) => (e) => f.set(k)({ target: { value: e.target.value.toUpperCase() } });

function CollegeTab() {
  const { can } = useAuth();
  const college = useLoad(() => setupApi.college(), []);
  const f = useForm({ name: "", code: "", address: "", phone: "", email: "" },
    (v) => ({ ...(!v.name.trim() && { name: "Required" }), ...(!/^[A-Z0-9]{2,20}$/.test(v.code) && { code: "2-20 uppercase letters/digits" }) }),
    (v) => setupApi.saveCollege(v), college.reload);
  return (
    <Card title="College profile" subtitle={college.data ? `${college.data.name} (${college.data.code})` : "Not configured yet"}>
      {can("college.manage") ? (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3"><ErrorBox error={f.apiError} /></div>
          <Field label="Name" required error={f.errors.name}><Input value={f.values.name} onChange={f.set("name")} placeholder={college.data?.name} /></Field>
          <Field label="Code" required error={f.errors.code}><Input value={f.values.code} onChange={upper(f, "code")} placeholder={college.data?.code} /></Field>
          <Field label="Email" error={f.errors.email}><Input value={f.values.email} onChange={f.set("email")} /></Field>
          <Field label="Address" error={f.errors.address}><Input value={f.values.address} onChange={f.set("address")} /></Field>
          <Field label="Phone" error={f.errors.phone}><Input value={f.values.phone} onChange={f.set("phone")} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Save</Button></div>
        </form>
      ) : <p className="text-sm text-[var(--text-muted)]">Read-only.</p>}
    </Card>
  );
}

function YearsTab() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const years = useLoad(() => setupApi.years(), []);
  const f = useForm({ label: "", startDate: "", endDate: "", current: "false" },
    (v) => {
      const e = {};
      if (!/^\d{4}-\d{2}$/.test(v.label)) e.label = "Format 2025-26";
      else if ((Number(v.label.slice(0, 4)) + 1) % 100 !== Number(v.label.slice(5))) e.label = "Years must be consecutive";
      if (!v.startDate) e.startDate = "Required";
      if (!v.endDate) e.endDate = "Required";
      if (v.startDate && v.endDate && v.endDate <= v.startDate) e.endDate = "Must be after start";
      return e;
    },
    (v) => setupApi.createYear({ ...v, current: v.current === "true" }), years.reload);
  return (
    <Card title="Academic years">
      {can("academic_year.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-5 mb-4">
          <div className="sm:col-span-5"><ErrorBox error={f.apiError} /></div>
          <Field label="Label" required error={f.errors.label || f.errors.labelConsistent}><Input placeholder="2025-26" value={f.values.label} onChange={f.set("label")} /></Field>
          <Field label="Start" required error={f.errors.startDate}><Input type="date" value={f.values.startDate} onChange={f.set("startDate")} /></Field>
          <Field label="End" required error={f.errors.endDate || f.errors.rangeValid}><Input type="date" value={f.values.endDate} onChange={f.set("endDate")} /></Field>
          <Field label="Current?"><Select value={f.values.current} onChange={f.set("current")} options={[{ value: "false", label: "No" }, { value: "true", label: "Yes" }]} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Add</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "label", header: "Label" }, { key: "startDate", header: "Start" }, { key: "endDate", header: "End" },
        {
          key: "current", header: "", render: (y) => y.current ? <Pill tone="green">Current</Pill> : can("academic_year.manage") &&
            <Button variant="secondary" onClick={() => setupApi.setCurrentYear(y.id).then(years.reload).catch((e) => showToast(e.message, "error"))}>Make current</Button>,
        },
      ]} rows={years.data} />
    </Card>
  );
}

function DepartmentsTab() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const depts = useLoad(() => setupApi.departments(), []);
  const hods = useLoad(() => (can("user.view") ? usersApi.list({ role: "HOD" }) : Promise.resolve([])), []);
  const del = useDelete(setupApi.deleteDepartment, depts.reload);
  const f = useForm({ name: "", code: "" },
    (v) => ({ ...(v.name.trim().length < 2 && { name: "At least 2 characters" }), ...(!/^[A-Z]{2,10}$/.test(v.code) && { code: "2-10 uppercase letters" }) }),
    (v) => setupApi.createDepartment(v), depts.reload);
  const assign = async (deptId, userId) => {
    try {
      await setupApi.assignHod(deptId, Number(userId));
      showToast("HOD assigned", "success");
      depts.reload();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
  return (
    <Card title="Departments" subtitle="The Principal assigns each department's HOD (the user must have the HOD role in that department).">
      {can("department.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-4 mb-4">
          <div className="sm:col-span-4"><ErrorBox error={f.apiError} /></div>
          <Field label="Name" required error={f.errors.name}><Input value={f.values.name} onChange={f.set("name")} /></Field>
          <Field label="Code" required error={f.errors.code}><Input value={f.values.code} onChange={upper(f, "code")} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Add department</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "code", header: "Code" }, { key: "name", header: "Name" },
        { key: "studentCount", header: "Students", align: "right" }, { key: "facultyCount", header: "Staff", align: "right" },
        {
          key: "hod", header: "HOD", render: (d) => can("hod.assign") ? (
            <Select className="min-w-48" placeholder={d.hodName || "Assign HOD…"} value="" onChange={(e) => e.target.value && assign(d.id, e.target.value)}
              options={(hods.data || []).filter((h) => h.departmentId === d.id && h.status === "ACTIVE").map((h) => ({ value: h.id, label: h.name }))} />
          ) : d.hodName || "—",
        },
        { key: "x", header: "", render: (d) => can("department.manage") && <Button variant="secondary" onClick={() => del(d.id, d.code)}><Trash2 className="w-3.5 h-3.5" /></Button> },
      ]} rows={depts.data} />
    </Card>
  );
}

function SlotsTab() {
  const { can } = useAuth();
  const slots = useLoad(() => setupApi.slots(), []);
  const del = useDelete(setupApi.deleteSlot, slots.reload);
  const f = useForm({ slotNo: "", startTime: "", endTime: "" },
    (v) => ({
      ...(!(v.slotNo >= 1 && v.slotNo <= 12) && { slotNo: "1-12" }), ...(!v.startTime && { startTime: "Required" }),
      ...(!v.endTime && { endTime: "Required" }), ...(v.startTime && v.endTime && v.endTime <= v.startTime && { endTime: "Must be after start" }),
    }),
    (v) => setupApi.createSlot({ ...v, slotNo: Number(v.slotNo) }), slots.reload);
  return (
    <Card title="Periods / slots" subtitle="Overlapping slots are rejected.">
      {can("slot.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-4 mb-4">
          <div className="sm:col-span-4"><ErrorBox error={f.apiError} /></div>
          <Field label="Slot no" required error={f.errors.slotNo}><Input type="number" value={f.values.slotNo} onChange={f.set("slotNo")} /></Field>
          <Field label="Start" required error={f.errors.startTime}><Input type="time" value={f.values.startTime} onChange={f.set("startTime")} /></Field>
          <Field label="End" required error={f.errors.endTime || f.errors.timeValid}><Input type="time" value={f.values.endTime} onChange={f.set("endTime")} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Add slot</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "slotNo", header: "Slot", render: (s) => `P${s.slotNo}` },
        { key: "startTime", header: "Start", render: (s) => s.startTime.slice(0, 5) }, { key: "endTime", header: "End", render: (s) => s.endTime.slice(0, 5) },
        { key: "x", header: "", render: (s) => can("slot.manage") && <Button variant="secondary" onClick={() => del(s.id, `P${s.slotNo}`)}><Trash2 className="w-3.5 h-3.5" /></Button> },
      ]} rows={slots.data} />
    </Card>
  );
}

function ClassesTab({ deptOptions, defaultDept }) {
  const { can } = useAuth();
  const classes = useLoad(() => setupApi.classes(), []);
  const del = useDelete(setupApi.deleteClass, classes.reload);
  const f = useForm({ departmentId: defaultDept || "", year: "", section: "", semester: "" },
    (v) => {
      const e = {};
      if (!v.departmentId) e.departmentId = "Required";
      if (!(v.year >= 1 && v.year <= 4)) e.year = "1-4";
      if (!/^[A-Z]$/.test(v.section)) e.section = "One uppercase letter";
      if (!(v.semester >= 1 && v.semester <= 8)) e.semester = "1-8";
      else if (v.year && ![2 * v.year - 1, 2 * v.year].includes(Number(v.semester))) e.semester = `Year ${v.year} has semesters ${2 * v.year - 1} and ${2 * v.year}`;
      return e;
    },
    (v) => setupApi.createClass({ departmentId: Number(v.departmentId), year: Number(v.year), section: v.section, semester: Number(v.semester) }), classes.reload);
  return (
    <Card title="Classes" subtitle="A class = department + year + section + semester.">
      {can("class.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-5 mb-4">
          <div className="sm:col-span-5"><ErrorBox error={f.apiError} /></div>
          <Field label="Department" required error={f.errors.departmentId}><Select placeholder="Select" value={f.values.departmentId} onChange={f.set("departmentId")} options={deptOptions} /></Field>
          <Field label="Year" required error={f.errors.year}><Input type="number" min="1" max="4" value={f.values.year} onChange={f.set("year")} /></Field>
          <Field label="Section" required error={f.errors.section}><Input maxLength={1} value={f.values.section} onChange={upper(f, "section")} /></Field>
          <Field label="Semester" required error={f.errors.semester || f.errors.semesterInYear}><Input type="number" min="1" max="8" value={f.values.semester} onChange={f.set("semester")} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Add class</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "code", header: "Class" }, { key: "semester", header: "Semester", align: "right" },
        { key: "x", header: "", render: (c) => can("class.manage") && <Button variant="secondary" onClick={() => del(c.id, c.code)}><Trash2 className="w-3.5 h-3.5" /></Button> },
      ]} rows={classes.data} />
    </Card>
  );
}

function SubjectsTab({ deptOptions, defaultDept }) {
  const { can } = useAuth();
  const subjects = useLoad(() => setupApi.subjects(), []);
  const del = useDelete(setupApi.deleteSubject, subjects.reload);
  const f = useForm({ departmentId: defaultDept || "", semester: "", name: "", code: "", credits: "", type: "THEORY" },
    (v) => {
      const e = {};
      if (!v.departmentId) e.departmentId = "Required";
      if (!(v.semester >= 1 && v.semester <= 8)) e.semester = "1-8";
      if (v.name.trim().length < 2) e.name = "At least 2 characters";
      if (!/^[A-Z]{2,5}\d{3,4}[A-Z]?$/.test(v.code)) e.code = "Like CS301 or CS301L";
      if (!(v.credits >= 1 && v.credits <= 6)) e.credits = "1-6";
      return e;
    },
    (v) => setupApi.createSubject({ ...v, departmentId: Number(v.departmentId), semester: Number(v.semester), credits: Number(v.credits) }), subjects.reload);
  return (
    <Card title="Subjects">
      {can("subject.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-7 mb-4">
          <div className="sm:col-span-7"><ErrorBox error={f.apiError} /></div>
          <Field label="Department" required error={f.errors.departmentId}><Select placeholder="Select" value={f.values.departmentId} onChange={f.set("departmentId")} options={deptOptions} /></Field>
          <Field label="Semester" required error={f.errors.semester}><Input type="number" value={f.values.semester} onChange={f.set("semester")} /></Field>
          <Field label="Code" required error={f.errors.code}><Input value={f.values.code} onChange={upper(f, "code")} /></Field>
          <Field label="Name" required error={f.errors.name}><Input value={f.values.name} onChange={f.set("name")} /></Field>
          <Field label="Credits" required error={f.errors.credits}><Input type="number" value={f.values.credits} onChange={f.set("credits")} /></Field>
          <Field label="Type"><Select value={f.values.type} onChange={f.set("type")} options={[{ value: "THEORY", label: "Theory" }, { value: "LAB", label: "Lab" }]} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Add</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "code", header: "Code" }, { key: "name", header: "Name" }, { key: "departmentCode", header: "Dept" },
        { key: "semester", header: "Sem", align: "right" }, { key: "credits", header: "Credits", align: "right" },
        { key: "type", header: "Type", render: (s) => <Pill tone={s.type === "LAB" ? "blue" : "slate"}>{s.type}</Pill> },
        { key: "x", header: "", render: (s) => can("subject.manage") && <Button variant="secondary" onClick={() => del(s.id, s.code)}><Trash2 className="w-3.5 h-3.5" /></Button> },
      ]} rows={subjects.data} />
    </Card>
  );
}

function MappingTab() {
  const { can } = useAuth();
  const classes = useLoad(() => setupApi.classes(), []);
  const subjects = useLoad(() => setupApi.subjects(), []);
  const faculty = useLoad(() => (can("user.view")
    ? Promise.all([usersApi.list({ role: "FACULTY" }), usersApi.list({ role: "HOD" })]).then(([a, b]) => [...a, ...b])
    : Promise.resolve([])), []);
  const mappings = useLoad(() => setupApi.mappings(), []);
  const del = useDelete(setupApi.unassign, mappings.reload);
  const f = useForm({ facultyId: "", subjectId: "", classId: "" },
    (v) => ({ ...(!v.facultyId && { facultyId: "Required" }), ...(!v.subjectId && { subjectId: "Required" }), ...(!v.classId && { classId: "Required" }) }),
    (v) => setupApi.assign({ facultyId: Number(v.facultyId), subjectId: Number(v.subjectId), classId: Number(v.classId) }), mappings.reload);
  const cls = (classes.data || []).find((c) => String(c.id) === String(f.values.classId));
  const subjectOptions = (subjects.data || []).filter((s) => !cls || (s.departmentId === cls.departmentId && s.semester === cls.semester))
    .map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }));
  return (
    <Card title="Faculty ↔ subject ↔ class" subtitle="Who teaches what to whom. The timetable only accepts these combinations.">
      {can("faculty_subject.manage") && (
        <form onSubmit={f.submit} className="grid gap-3 sm:grid-cols-4 mb-4">
          <div className="sm:col-span-4"><ErrorBox error={f.apiError} /></div>
          <Field label="Class" required error={f.errors.classId}><Select placeholder="Select" value={f.values.classId} onChange={f.set("classId")} options={(classes.data || []).map((c) => ({ value: c.id, label: `${c.code} (sem ${c.semester})` }))} /></Field>
          <Field label="Subject" required error={f.errors.subjectId}><Select placeholder="Select" value={f.values.subjectId} onChange={f.set("subjectId")} options={subjectOptions} /></Field>
          <Field label="Faculty" required error={f.errors.facultyId}><Select placeholder="Select" value={f.values.facultyId} onChange={f.set("facultyId")} options={(faculty.data || []).filter((u) => u.status === "ACTIVE").map((u) => ({ value: u.id, label: `${u.name} (${u.departmentCode || ""})` }))} /></Field>
          <div className="flex items-end"><Button size="lg" type="submit" loading={f.busy}>Assign</Button></div>
        </form>
      )}
      <Table columns={[
        { key: "classCode", header: "Class" }, { key: "subjectCode", header: "Subject", render: (m) => `${m.subjectCode} · ${m.subjectName}` },
        { key: "facultyName", header: "Faculty" },
        { key: "x", header: "", render: (m) => can("faculty_subject.manage") && <Button variant="secondary" onClick={() => del(m.id, `${m.facultyName} → ${m.subjectCode}`)}><Trash2 className="w-3.5 h-3.5" /></Button> },
      ]} rows={mappings.data} />
    </Card>
  );
}

export function SetupPage() {
  const { user, can } = useAuth();
  const depts = useLoad(() => setupApi.departments(), []);
  const deptOptions = (depts.data || []).map((d) => ({ value: d.id, label: `${d.code} · ${d.name}` }));
  const tabs = [
    { id: "college", label: "College" },
    { id: "years", label: "Academic years" },
    { id: "departments", label: "Departments" },
    { id: "slots", label: "Periods" },
    { id: "classes", label: "Classes" },
    { id: "subjects", label: "Subjects" },
    can("faculty_subject.manage") || can("timetable.view") ? { id: "mapping", label: "Faculty mapping" } : null,
  ].filter(Boolean);
  const [tab, setTab] = useState(user?.departmentId ? "classes" : "college");
  const defaultDept = user?.departmentId || "";
  return (
    <div>
      <PageHeader title="Academic Setup" description="College, academic years, departments, periods, classes, subjects and faculty mapping." />
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {tab === "college" && <CollegeTab />}
      {tab === "years" && <YearsTab />}
      {tab === "departments" && <DepartmentsTab />}
      {tab === "slots" && <SlotsTab />}
      {tab === "classes" && <ClassesTab deptOptions={deptOptions} defaultDept={defaultDept} />}
      {tab === "subjects" && <SubjectsTab deptOptions={deptOptions} defaultDept={defaultDept} />}
      {tab === "mapping" && <MappingTab />}
    </div>
  );
}
