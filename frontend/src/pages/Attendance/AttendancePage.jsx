import { useEffect, useState } from "react";
import { Lock, Save } from "lucide-react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Field, Input, Pill, Select, StatusPill, Table, Tabs, todayISO, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useLiveEvent } from "../../context/RealtimeContext";
import { useToast } from "../../context/ToastContext";
import { attendanceApi, setupApi, timetableApi } from "../../services/campusApi";

const NEXT = { PRESENT: "ABSENT", ABSENT: "LATE", LATE: "OD", OD: "PRESENT" };
const CELL = {
  PRESENT: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300",
  ABSENT: "border-rose-400 bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200",
  LATE: "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
  OD: "border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300",
};

/** Roster: everyone starts PRESENT; tap a student to cycle Absent → Late → OD → Present. */
function RosterPanel({ period, date, onSaved }) {
  const { showToast } = useToast();
  const roster = useLoad(() => attendanceApi.roster(period.entryId, date), [period.entryId, date]);
  const [statuses, setStatuses] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (roster.data) setStatuses(Object.fromEntries(roster.data.students.map((s) => [s.studentId, s.status])));
  }, [roster.data]);

  if (roster.error) return <ErrorBox error={roster.error} />;
  if (!roster.data) return <p className="text-sm text-[var(--text-muted)]">Loading roster…</p>;
  const r = roster.data;
  const counts = Object.values(statuses).reduce((a, s) => ({ ...a, [s]: (a[s] || 0) + 1 }), {});

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const records = Object.entries(statuses).map(([studentId, status]) => ({ studentId: Number(studentId), status }));
      const s = await attendanceApi.mark(period.entryId, date, records);
      showToast(`Saved: ${s.present} present, ${s.absent} absent, ${s.late} late, ${s.od} OD`, "success");
      roster.reload();
      onSaved?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={`${period.classCode} · ${period.subjectCode} · P${period.slotNo}`}
      subtitle={`${date} · ${period.subjectName} · room ${period.room}${period.substitution ? " · you are substituting" : ""}`}
      actions={
        <>
          {r.sessionStatus ? <StatusPill status={r.sessionStatus} /> : <Pill>Not marked yet</Pill>}
          {r.locked && <Pill tone="slate"><Lock className="w-3 h-3 mr-1" />Locked{r.canEdit ? " – HOD edit (logged)" : ""}</Pill>}
          {r.sessionId && !r.locked && <Button variant="secondary" onClick={() => attendanceApi.lock(r.sessionId).then(roster.reload).catch((e) => showToast(e.message, "error"))}><Lock className="w-4 h-4" />Lock now</Button>}
          {r.canEdit && <Button onClick={save} loading={busy}><Save className="w-4 h-4" />{r.sessionId ? "Update" : "Submit"} attendance</Button>}
        </>
      }
    >
      <ErrorBox error={error} />
      <div className="flex flex-wrap gap-2 mb-3 text-xs">
        {["PRESENT", "ABSENT", "LATE", "OD"].map((s) => <span key={s}><StatusPill status={s} /> {counts[s] || 0}</span>)}
        <span className="text-[var(--text-muted)]">Tap a student to change status.</span>
      </div>
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {r.students.map((s) => (
          <button key={s.studentId} type="button" disabled={!r.canEdit}
            onClick={() => setStatuses((x) => ({ ...x, [s.studentId]: NEXT[x[s.studentId]] }))}
            className={`text-left rounded-xl border p-2.5 transition-colors disabled:cursor-not-allowed ${CELL[statuses[s.studentId]]}`}>
            <div className="text-xs font-mono opacity-70">{s.rollNo}</div>
            <div className="text-sm font-semibold truncate">{s.name}</div>
            <div className="text-[11px] font-bold">{statuses[s.studentId]}{s.leaveType ? ` · on ${s.leaveType}` : ""}</div>
          </button>
        ))}
      </div>
      {r.students.length === 0 && <p className="text-sm text-[var(--text-muted)]">No active students in this class.</p>}
    </Card>
  );
}

function MarkTab() {
  const [date, setDate] = useState(todayISO());
  const periods = useLoad(() => timetableApi.myDay(date), [date]);
  const [selected, setSelected] = useState(null);
  return (
    <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
      <Card title="My periods" actions={<Input type="date" value={date} max={todayISO()} onChange={(e) => { setDate(e.target.value); setSelected(null); }} />}>
        <ErrorBox error={periods.error} />
        <div className="space-y-1.5">
          {(periods.data || []).map((p) => (
            <button key={`${p.entryId}-${p.slotNo}`} type="button" onClick={() => setSelected(p)}
              className={`w-full text-left px-3 py-2 rounded-xl border text-sm ${selected?.entryId === p.entryId ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--card-border)]"}`}>
              <div className="flex justify-between">
                <b className="text-[var(--text-primary)]">P{p.slotNo} · {p.classCode}</b>
                {p.sessionStatus ? <StatusPill status={p.sessionStatus} /> : <Pill>to mark</Pill>}
              </div>
              <div className="text-xs text-[var(--text-muted)]">{p.subjectCode} · {p.startTime?.slice(0, 5)} · {p.room} {p.substitution && "· substitute"}</div>
            </button>
          ))}
          {periods.data?.length === 0 && <p className="text-sm text-[var(--text-muted)]">No periods on this day.</p>}
        </div>
      </Card>
      <div>{selected ? <RosterPanel period={selected} date={date} onSaved={periods.reload} /> : <Card><p className="text-sm text-[var(--text-muted)]">Choose a period to take attendance.</p></Card>}</div>
    </div>
  );
}

/** HOD/report viewers: sessions of a class on a date, and HOD edits of locked sessions. */
function ClassSessionsTab() {
  const { user } = useAuth();
  const classes = useLoad(() => setupApi.classes(user?.departmentId || undefined), []);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(todayISO());
  const sessions = useLoad(() => (classId ? attendanceApi.sessions(classId, date) : Promise.resolve([])), [classId, date]);
  const tt = useLoad(async () => {
    if (!classId) return null;
    const list = await timetableApi.list({ status: "APPROVED" });
    const t = list.find((x) => String(x.classId) === String(classId));
    return t ? timetableApi.get(t.id) : null;
  }, [classId]);
  const [editPeriod, setEditPeriod] = useState(null);
  useLiveEvent("attendance.updated", (e) => String(e.classId) === String(classId) && sessions.reload());
  const weekday = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][new Date(date + "T00:00:00").getDay()];
  const dayEntries = (tt.data?.entries || []).filter((e) => e.day === weekday);

  return (
    <div className="space-y-5">
      <Card title="Class attendance">
        <div className="grid gap-3 sm:grid-cols-3 mb-4">
          <Field label="Class"><Select placeholder="Select class" value={classId} onChange={(e) => { setClassId(e.target.value); setEditPeriod(null); }} options={(classes.data || []).map((c) => ({ value: c.id, label: c.code }))} /></Field>
          <Field label="Date"><Input type="date" value={date} max={todayISO()} onChange={(e) => { setDate(e.target.value); setEditPeriod(null); }} /></Field>
        </div>
        <Table columns={[
          { key: "slotNo", header: "Period", render: (s) => `P${s.slotNo}` }, { key: "subjectCode", header: "Subject" }, { key: "facultyName", header: "Faculty" },
          { key: "present", header: "P", align: "right" }, { key: "absent", header: "A", align: "right" }, { key: "late", header: "L", align: "right" }, { key: "od", header: "OD", align: "right" },
          { key: "status", header: "Status", render: (s) => <StatusPill status={s.status} /> },
        ]} rows={sessions.data} empty={classId ? "No sessions recorded for this date." : "Choose a class."} />
        {dayEntries.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <span className="text-xs text-[var(--text-muted)]">Open a period (HOD can record or edit, even after lock):</span>
            {dayEntries.map((e) => (
              <Button key={e.id} variant="secondary" onClick={() => setEditPeriod({ ...e, entryId: e.id, classCode: tt.data.classCode })}>P{e.slotNo} {e.subjectCode}</Button>
            ))}
          </div>
        )}
      </Card>
      {editPeriod && <RosterPanel period={editPeriod} date={date} onSaved={sessions.reload} />}
    </div>
  );
}

export function AttendancePage() {
  const { can } = useAuth();
  const tabs = [
    can("attendance.mark") && { id: "mark", label: "Take attendance" },
    can("attendance.view_report") && { id: "class", label: "Class sessions" },
  ].filter(Boolean);
  const [tab, setTab] = useState(tabs[0]?.id);
  return (
    <div>
      <PageHeader title="Attendance" description="Students load from the timetable and default to present. Sessions lock after the edit window; after that only the HOD can edit and every change is audit-logged." />
      {tabs.length > 1 && <Tabs tabs={tabs} active={tab} onChange={setTab} />}
      {tab === "mark" && <MarkTab />}
      {tab === "class" && <ClassSessionsTab />}
    </div>
  );
}
