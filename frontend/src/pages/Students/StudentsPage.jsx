import { useState } from "react";
import { PageHeader } from "../../components/common/StatCard";
import { Card, ErrorBox, Field, Input, Select, StatusPill, Table, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { setupApi, usersApi } from "../../services/campusApi";

/** Student lists per class. Faculty can see the classes they teach. */
export function StudentsPage() {
  const { user } = useAuth();
  const classes = useLoad(() => setupApi.classes(user?.departmentId || undefined), []);
  const mine = useLoad(() => setupApi.mappings({ facultyId: user?.id }).catch(() => []), []);
  const [classId, setClassId] = useState("");
  const [q, setQ] = useState("");
  const students = useLoad(() => (classId ? usersApi.students({ classId }) : Promise.resolve([])), [classId]);
  const taught = new Map((mine.data || []).map((m) => [m.classId, m.classCode]));
  const options = [...(classes.data || []).map((c) => ({ value: c.id, label: c.code })),
    ...[...taught].filter(([id]) => !(classes.data || []).some((c) => c.id === id)).map(([id, code]) => ({ value: id, label: code }))];
  const rows = (students.data || []).filter((s) => !q || `${s.name} ${s.rollNo} ${s.regNo}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title="Students" description="Class-wise student lists. Use User Management to add or bulk-import students." />
      <Card>
        <div className="grid gap-3 sm:grid-cols-3 mb-4">
          <Field label="Class"><Select placeholder="Select class" value={classId} onChange={(e) => setClassId(e.target.value)} options={options} /></Field>
          <Field label="Search"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, roll or reg no" /></Field>
        </div>
        <ErrorBox error={students.error} />
        <Table columns={[
          { key: "rollNo", header: "Roll" }, { key: "name", header: "Name" }, { key: "regNo", header: "Reg no" }, { key: "email", header: "Email" },
          { key: "admissionYear", header: "Admitted", align: "right" }, { key: "parentName", header: "Parent" },
          { key: "status", header: "Status", render: (s) => <StatusPill status={s.status} /> },
        ]} rows={rows} empty={classId ? "No students." : "Choose a class."} />
      </Card>
    </div>
  );
}
