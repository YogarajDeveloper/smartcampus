import { Activity, Building2, CalendarCheck, ClipboardList, GraduationCap, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader, StatCard } from "../../components/common/StatCard";
import { Card, ErrorBox, Pill, StatusPill, Table, pctTone, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useLiveEvent, useRealtime } from "../../context/RealtimeContext";
import { miscApi } from "../../services/campusApi";

/** "Dr. Meera Raman" -> "Meera": skip honorifics so the greeting uses the person's name. */
const HONORIFICS = /^(dr|prof|mr|mrs|ms|miss|mx|sir)\.?$/i;
function greetingName(name) {
  const parts = (name || "").trim().split(/\s+/);
  return parts.find((p) => !HONORIFICS.test(p)) || parts[0] || "";
}

function Bar({ value }) {
  const tone = value >= 75 ? "bg-emerald-500" : value >= 65 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="h-2 w-full rounded-full bg-[var(--canvas-bg)] overflow-hidden">
      <div className={`h-full ${tone} transition-all`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

function AttendanceCard({ summary, title }) {
  if (!summary) return null;
  return (
    <Card title={title || "My attendance"} subtitle={`${summary.classCode} · threshold ${summary.threshold}%`}
      actions={<Pill tone={pctTone(summary.percentage, summary.threshold)}>{summary.percentage}% overall</Pill>}>
      {summary.shortage && (
        <div className="mb-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm p-3">
          Attendance shortage: {summary.percentage}% is below {summary.threshold}%.
        </div>
      )}
      <div className="space-y-3">
        {summary.subjects.map((s) => (
          <div key={s.subjectId}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[var(--text-primary)]">{s.subjectCode} · {s.subjectName}</span>
              <span className="tabular-nums text-[var(--text-secondary)]">{s.attended}/{s.conducted} · {s.percentage}%</span>
            </div>
            <Bar value={s.percentage} />
          </div>
        ))}
        {summary.subjects.length === 0 && <p className="text-sm text-[var(--text-muted)]">No classes recorded yet.</p>}
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const rt = useRealtime();
  const { data, error, reload } = useLoad(() => miscApi.dashboard(), []);
  useLiveEvent("attendance.updated", reload);
  useLiveEvent("timetable.updated", reload);

  const college = data?.college;
  const dept = data?.department;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${greetingName(user?.name)}`}
        description={`${user?.role}${user?.department ? " · " + user.department : ""} · ${data?.today || ""}`}
        actions={<Pill tone={rt?.connected ? "green" : "slate"}><Activity className="w-3 h-3 mr-1" />{rt?.connected ? "Live" : "Offline"}</Pill>}
      />
      <ErrorBox error={error} />

      {college && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Today's attendance" value={`${college.todayPercentage}%`} subtitle={`${college.todayRecords} records`} icon={<CalendarCheck className="w-5 h-5" />} />
            <StatCard title="Students" value={college.students} icon={<GraduationCap className="w-5 h-5" />} />
            <StatCard title="Faculty" value={college.faculty} icon={<Users className="w-5 h-5" />} />
            <StatCard title="Timetables awaiting approval" value={college.pendingTimetables} subtitle={<Link className="underline" to="/timetable">Review</Link>} icon={<ClipboardList className="w-5 h-5" />} />
          </div>
          <Card title="Today's attendance by department" subtitle="Updates live as faculty mark attendance">
            <div className="space-y-4">
              {college.departments.map((d) => (
                <div key={d.departmentId}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-[var(--text-primary)]"><Building2 className="inline w-4 h-4 mr-1" />{d.code} · {d.name}</span>
                    <span className="tabular-nums text-[var(--text-secondary)]">{d.total ? `${d.present}/${d.total} · ${d.percentage}%` : "No sessions yet"}</span>
                  </div>
                  <Bar value={d.total ? d.percentage : 0} />
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {dept && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title={`${dept.departmentName} today`} value={`${dept.todayPercentage}%`} icon={<CalendarCheck className="w-5 h-5" />} />
            <StatCard title="Students" value={dept.students} icon={<GraduationCap className="w-5 h-5" />} />
            <StatCard title="Faculty" value={dept.faculty} icon={<Users className="w-5 h-5" />} />
            <StatCard title="Pending leave/OD" value={dept.pendingLeaves} subtitle={<Link className="underline" to="/leaves">Open</Link>} icon={<ClipboardList className="w-5 h-5" />} />
          </div>
          <Card title="Classes today">
            <Table
              columns={[
                { key: "code", header: "Class" },
                { key: "present", header: "Present", align: "right" },
                { key: "total", header: "Records", align: "right" },
                { key: "percentage", header: "%", align: "right", render: (c) => (c.total ? <Pill tone={pctTone(c.percentage)}>{c.percentage}%</Pill> : "—") },
              ]}
              rows={dept.classes}
              empty="No classes configured."
            />
            <div className="flex gap-2 mt-3 flex-wrap">
              {Object.entries(dept.timetables || {}).map(([k, v]) => (
                <span key={k} className="text-xs text-[var(--text-secondary)]"><StatusPill status={k} /> {v}</span>
              ))}
            </div>
          </Card>
        </>
      )}

      {data?.myPeriods?.length > 0 && (
        <Card title="My timetable today" actions={<Link to="/attendance" className="text-sm underline text-[var(--accent)]">Take attendance</Link>}>
          <Table
            columns={[
              { key: "slotNo", header: "Period", render: (p) => `P${p.slotNo} · ${p.startTime?.slice(0, 5)}–${p.endTime?.slice(0, 5)}` },
              { key: "classCode", header: "Class" },
              { key: "subjectCode", header: "Subject", render: (p) => `${p.subjectCode} · ${p.subjectName}` },
              { key: "facultyName", header: "Faculty", render: (p) => <>{p.facultyName} {p.substitution && <Pill tone="blue">substitute</Pill>}</> },
              { key: "room", header: "Room" },
              { key: "sessionStatus", header: "Attendance", render: (p) => (p.sessionStatus ? <StatusPill status={p.sessionStatus} /> : <Pill>not marked</Pill>) },
            ]}
            rows={data.myPeriods.map((p, i) => ({ ...p, id: `${p.entryId}-${i}` }))}
          />
        </Card>
      )}

      <AttendanceCard summary={data?.myAttendance} />
      {data?.children?.map((c) => <AttendanceCard key={c.studentId} summary={c} title={`${c.studentName}'s attendance`} />)}

      {data && !college && !dept && !data.myPeriods?.length && !data.myAttendance && !data.children?.length && (
        <Card title="Getting started">
          <p className="text-sm text-[var(--text-secondary)]">Use the menu to manage the areas your role has access to.</p>
        </Card>
      )}
    </div>
  );
}
