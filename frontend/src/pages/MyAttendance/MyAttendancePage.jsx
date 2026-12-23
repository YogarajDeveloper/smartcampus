import { PageHeader } from "../../components/common/StatCard";
import { Card, ErrorBox, Pill, Table, pctTone, useLoad } from "../../components/common/ui";
import { useLiveEvent } from "../../context/RealtimeContext";
import { attendanceApi } from "../../services/campusApi";

/** Student (or parent: each child) attendance % per subject and overall, with shortage alert. */
export function MyAttendancePage() {
  const mine = useLoad(() => attendanceApi.mine(), []);
  useLiveEvent("attendance.updated", mine.reload);
  return (
    <div className="space-y-5">
      <PageHeader title="My Attendance" description="LATE and OD count as attended. Below the threshold you (and your parent) are alerted." />
      <ErrorBox error={mine.error} />
      {(mine.data || []).map((s) => (
        <Card key={s.studentId} title={`${s.studentName} (${s.rollNo})`} subtitle={s.classCode}
          actions={<Pill tone={pctTone(s.percentage, s.threshold)}>{s.attended}/{s.conducted} · {s.percentage}%</Pill>}>
          {s.shortage && <div className="mb-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm p-3">Attendance shortage: below {s.threshold}%.</div>}
          <Table columns={[
            { key: "subjectCode", header: "Code" }, { key: "subjectName", header: "Subject" },
            { key: "conducted", header: "Conducted", align: "right" }, { key: "attended", header: "Attended", align: "right" },
            { key: "percentage", header: "%", align: "right", render: (x) => <Pill tone={pctTone(x.percentage, s.threshold)}>{x.percentage}%</Pill> },
          ]} rows={s.subjects.map((x) => ({ ...x, id: x.subjectId }))} empty="No classes recorded yet." />
          {s.recentAbsences.length > 0 && (
            <>
              <h3 className="text-sm font-semibold mt-4 mb-1 text-[var(--text-primary)]">Recent absences</h3>
              <div className="flex flex-wrap gap-1.5">{s.recentAbsences.map((a, i) => <Pill key={i} tone="red">{a.date} P{a.slotNo} {a.subjectCode}</Pill>)}</div>
            </>
          )}
        </Card>
      ))}
      {mine.data?.length === 0 && <Card><p className="text-sm text-[var(--text-muted)]">No student record is linked to this account.</p></Card>}
    </div>
  );
}
