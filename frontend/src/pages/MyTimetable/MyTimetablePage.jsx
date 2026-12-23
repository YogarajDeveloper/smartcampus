import { PageHeader } from "../../components/common/StatCard";
import { Card, DAYS, ErrorBox, Pill, StatusPill, Table, useLoad } from "../../components/common/ui";
import { useLiveEvent } from "../../context/RealtimeContext";
import { setupApi, timetableApi } from "../../services/campusApi";

/** "My timetable today" + the published week grid (students: their class; faculty: their periods). */
export function MyTimetablePage() {
  const today = useLoad(() => timetableApi.myDay(), []);
  const week = useLoad(() => timetableApi.myWeek(), []);
  const slots = useLoad(() => setupApi.slots(), []);
  useLiveEvent("timetable.updated", () => { today.reload(); week.reload(); });
  const cell = (day, slotNo) => (week.data || []).filter((e) => e.day === day && e.slotNo === slotNo);

  return (
    <div className="space-y-5">
      <PageHeader title="My Timetable" description="Only approved (published) timetables are shown. Substitutions appear on the day they apply." />
      <ErrorBox error={today.error || week.error} />
      <Card title="Today">
        <Table columns={[
          { key: "slotNo", header: "Period", render: (p) => `P${p.slotNo} · ${p.startTime?.slice(0, 5)}–${p.endTime?.slice(0, 5)}` },
          { key: "classCode", header: "Class" }, { key: "subjectCode", header: "Subject", render: (p) => `${p.subjectCode} · ${p.subjectName}` },
          { key: "facultyName", header: "Faculty", render: (p) => <>{p.facultyName} {p.substitution && <Pill tone="blue">substitute</Pill>}</> },
          { key: "room", header: "Room" },
          { key: "sessionStatus", header: "Attendance", render: (p) => (p.sessionStatus ? <StatusPill status={p.sessionStatus} /> : "—") },
        ]} rows={(today.data || []).map((p, i) => ({ ...p, id: i }))} empty="No classes today." />
      </Card>
      <Card title="Week">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-1">
            <thead>
              <tr>
                <th />
                {(slots.data || []).map((s) => <th key={s.id} className="text-[var(--text-secondary)]">P{s.slotNo}<div className="font-normal">{s.startTime.slice(0, 5)}</div></th>)}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((d) => (
                <tr key={d}>
                  <td className="font-semibold text-[var(--text-secondary)] pr-2">{d.slice(0, 3)}</td>
                  {(slots.data || []).map((s) => (
                    <td key={s.id} className="align-top min-w-[100px] h-14 rounded-lg border border-[var(--card-border)] p-1.5">
                      {cell(d, s.slotNo).map((e) => (
                        <div key={e.id}>
                          <b className="text-[var(--text-primary)]">{e.subjectCode}</b>
                          <div className="text-[var(--text-muted)] truncate">{e.facultyName}</div>
                          <div className="text-[var(--text-muted)]">{e.room}</div>
                        </div>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
