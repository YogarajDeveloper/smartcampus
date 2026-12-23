import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, GripVertical, RotateCcw, Save, Send, Trash2, XCircle } from "lucide-react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, DAYS, ErrorBox, Field, Input, Pill, Select, StatusPill, Table, Tabs, todayISO, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useLiveEvent } from "../../context/RealtimeContext";
import { useToast } from "../../context/ToastContext";
import { setupApi, timetableApi, usersApi } from "../../services/campusApi";

const key = (day, slotId) => `${day}#${slotId}`;

/**
 * Drag-and-drop grid builder (days x periods).
 * Drag a "who teaches what" card from the palette onto a cell (or click a card, then click a cell).
 * Cells can be dragged to move them. Save validates on the server and highlights clashes.
 */
function Builder({ timetable, onChanged }) {
  const { can } = useAuth();
  const { showToast } = useToast();
  const slots = useLoad(() => setupApi.slots(), []);
  const mappings = useLoad(() => setupApi.mappings({ classId: timetable.classId }), [timetable.classId]);
  const [cells, setCells] = useState({});
  const [picked, setPicked] = useState(null);
  const [room, setRoom] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    const m = {};
    timetable.entries.forEach((e) => {
      m[key(e.day, e.slotId)] = { subjectId: e.subjectId, subjectCode: e.subjectCode, subjectType: e.subjectType, facultyId: e.facultyId, facultyName: e.facultyName, room: e.room };
    });
    setCells(m);
    setError(null);
    setRemarks("");
  }, [timetable]);

  const editable = can("timetable.edit") && (timetable.status === "DRAFT" || timetable.status === "REJECTED");
  const problemCells = useMemo(() => {
    const s = new Map();
    (error?.details || []).forEach((d) => {
      if (!d.day || !d.slotNo) return;
      const slot = (slots.data || []).find((x) => x.slotNo === d.slotNo);
      if (slot) s.set(key(d.day, slot.id), d.type);
    });
    return s;
  }, [error, slots.data]);

  const place = (cellKey, item) => {
    if (!editable) return;
    setCells((c) => ({ ...c, [cellKey]: { ...item, room: item.room || room || c[cellKey]?.room || "" } }));
  };

  const onDrop = (e, cellKey) => {
    e.preventDefault();
    try {
      const data = JSON.parse(e.dataTransfer.getData("text/plain"));
      if (data.from) {
        setCells((c) => {
          const next = { ...c };
          const moving = next[data.from];
          if (!moving) return c;
          next[data.from] = next[cellKey];
          next[cellKey] = moving;
          if (!next[data.from]) delete next[data.from];
          return next;
        });
      } else place(cellKey, data);
    } catch {
      /* ignore foreign drops */
    }
  };

  const run = async (label, fn, okMsg) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
      showToast(okMsg, "success");
      onChanged();
    } catch (err) {
      setError(err);
      if (err.status !== 400 && err.status !== 409) showToast(err.message, "error");
    } finally {
      setBusy("");
    }
  };

  const save = () => {
    const missingRoom = Object.entries(cells).find(([, v]) => !v.room?.trim());
    if (missingRoom) return setError({ message: "Every period needs a room", details: [`Set a room for ${missingRoom[0].replace("#", " slot ")}`] });
    const entries = Object.entries(cells).map(([k, v]) => {
      const [day, slotId] = k.split("#");
      return { day, slotId: Number(slotId), subjectId: v.subjectId, facultyId: v.facultyId, room: v.room.trim() };
    });
    return run("save", () => timetableApi.saveEntries(timetable.id, entries), "Timetable saved – no clashes");
  };

  const palette = (mappings.data || []).map((m) => ({ subjectId: m.subjectId, subjectCode: m.subjectCode, subjectType: m.subjectType, facultyId: m.facultyId, facultyName: m.facultyName, id: m.id }));

  return (
    <Card
      title={`${timetable.classCode} · ${timetable.academicYear}`}
      subtitle={timetable.remarks ? `Remarks: ${timetable.remarks}` : `Semester ${timetable.semester}`}
      actions={
        <>
          <StatusPill status={timetable.status} />
          {editable && <Button onClick={save} loading={busy === "save"}><Save className="w-4 h-4" />Save</Button>}
          {can("timetable.submit") && editable && <Button variant="secondary" loading={busy === "submit"} onClick={() => run("submit", () => timetableApi.submit(timetable.id), "Submitted for approval")}><Send className="w-4 h-4" />Submit</Button>}
          {can("timetable.edit") && timetable.status === "APPROVED" && <Button variant="secondary" loading={busy === "reopen"} onClick={() => run("reopen", () => timetableApi.reopen(timetable.id), "Reopened for editing")}><RotateCcw className="w-4 h-4" />Reopen</Button>}
        </>
      }
    >
      <ErrorBox error={error} />
      {can("timetable.approve") && timetable.status === "SUBMITTED" && (
        <div className="flex flex-wrap gap-2 items-end mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10">
          <Field label="Remarks (required to reject)"><Input value={remarks} onChange={(e) => setRemarks(e.target.value)} className="min-w-72" /></Field>
          <Button variant="success" loading={busy === "approve"} onClick={() => run("approve", () => timetableApi.approve(timetable.id, remarks), "Approved and published")}><CheckCircle2 className="w-4 h-4" />Approve & publish</Button>
          <Button variant="danger" loading={busy === "reject"} onClick={() => run("reject", () => timetableApi.reject(timetable.id, remarks), "Rejected")}><XCircle className="w-4 h-4" />Reject</Button>
        </div>
      )}

      {editable && (
        <div className="mb-4">
          <div className="flex flex-wrap items-end gap-3 mb-2">
            <p className="text-xs text-[var(--text-muted)]">Drag a card onto the grid (or click a card, then a cell). Drag cells to move them.</p>
            <Field label="Default room"><Input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="A-301" className="w-32" /></Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {palette.map((p) => (
              <div key={p.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify(p))}
                onClick={() => setPicked(picked?.id === p.id ? null : p)}
                className={`cursor-grab select-none px-3 py-2 rounded-xl border text-xs ${picked?.id === p.id ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--card-border)] bg-[var(--canvas-bg)]"}`}>
                <GripVertical className="inline w-3 h-3 mr-1 opacity-50" />
                <b>{p.subjectCode}</b> {p.subjectType === "LAB" && <Pill tone="blue">LAB</Pill>}
                <div className="text-[var(--text-muted)]">{p.facultyName}</div>
              </div>
            ))}
            {palette.length === 0 && <p className="text-sm text-amber-600">No faculty mapped to this class yet. Add them in Academic Setup → Faculty mapping.</p>}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-separate border-spacing-1">
          <thead>
            <tr>
              <th className="text-left text-[var(--text-secondary)] p-1">Day</th>
              {(slots.data || []).map((s) => (
                <th key={s.id} className="text-[var(--text-secondary)] p-1 font-semibold">P{s.slotNo}<div className="font-normal">{s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)}</div></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr key={day}>
                <td className="font-semibold text-[var(--text-secondary)] pr-2">{day.slice(0, 3)}</td>
                {(slots.data || []).map((s) => {
                  const k = key(day, s.id);
                  const c = cells[k];
                  const problem = problemCells.get(k);
                  return (
                    <td key={k}
                      onDragOver={(e) => editable && e.preventDefault()}
                      onDrop={(e) => onDrop(e, k)}
                      onClick={() => picked && place(k, picked)}
                      className={`align-top min-w-[110px] h-16 rounded-lg border p-1.5 ${problem ? "border-rose-500 bg-rose-50 dark:bg-rose-500/10" : c ? "border-[var(--accent-ring)] bg-[var(--accent-soft)]/60" : "border-dashed border-[var(--card-border)]"}`}>
                      {c ? (
                        <div draggable={editable} onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify({ from: k }))}>
                          <div className="flex justify-between gap-1">
                            <b className="text-[var(--text-primary)]">{c.subjectCode}</b>
                            {editable && <button type="button" onClick={(e) => { e.stopPropagation(); setCells((x) => { const n = { ...x }; delete n[k]; return n; }); }} className="text-[var(--text-muted)] hover:text-rose-600"><Trash2 className="w-3 h-3" /></button>}
                          </div>
                          <div className="text-[var(--text-muted)] truncate">{c.facultyName}</div>
                          {editable ? (
                            <input value={c.room} onClick={(e) => e.stopPropagation()} onChange={(e) => setCells((x) => ({ ...x, [k]: { ...x[k], room: e.target.value } }))}
                              placeholder="Room" className={`mt-0.5 w-full bg-transparent border-b text-[11px] focus:outline-none ${c.room ? "border-transparent" : "border-rose-400"}`} />
                          ) : <div className="text-[var(--text-muted)]">{c.room}</div>}
                          {problem && <Pill tone="red">{problem.replace("_", " ")}</Pill>}
                        </div>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function TimetablesTab() {
  const { can, user } = useAuth();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState(can("timetable.approve") ? "SUBMITTED" : "");
  const list = useLoad(() => timetableApi.list({ status: statusFilter }), [statusFilter]);
  const classes = useLoad(() => (can("timetable.edit") ? setupApi.classes(user?.departmentId) : Promise.resolve([])), []);
  const [selectedId, setSelectedId] = useState(null);
  const selected = useLoad(() => (selectedId ? timetableApi.get(selectedId) : Promise.resolve(null)), [selectedId]);
  const [newClass, setNewClass] = useState("");
  useLiveEvent("timetable.updated", () => { list.reload(); if (selectedId) selected.reload(); });

  const create = async () => {
    if (!newClass) return;
    try {
      const t = await timetableApi.create(Number(newClass));
      showToast("Draft timetable created", "success");
      setNewClass("");
      setStatusFilter("");
      await list.reload();
      setSelectedId(t.id);
    } catch (err) {
      showToast(err.message, "error");
    }
  };
  const existing = new Set((list.data || []).map((t) => t.classId));

  return (
    <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
      <Card title="Timetables">
        <Select className="mb-3" placeholder="All statuses" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          options={["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"].map((s) => ({ value: s, label: s }))} />
        <ErrorBox error={list.error} />
        <div className="space-y-1.5">
          {(list.data || []).map((t) => (
            <button key={t.id} type="button" onClick={() => setSelectedId(t.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-sm ${selectedId === t.id ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--card-border)]"}`}>
              <span className="font-medium text-[var(--text-primary)]">{t.classCode}</span>
              <StatusPill status={t.status} />
            </button>
          ))}
          {list.data?.length === 0 && <p className="text-sm text-[var(--text-muted)]">None.</p>}
        </div>
        {can("timetable.edit") && (
          <div className="mt-4 flex gap-2">
            <Select placeholder="New timetable for…" value={newClass} onChange={(e) => setNewClass(e.target.value)}
              options={(classes.data || []).filter((c) => !existing.has(c.id)).map((c) => ({ value: c.id, label: c.code + ` (sem ${c.semester})` }))} />
            <Button onClick={create} disabled={!newClass}>Create</Button>
          </div>
        )}
      </Card>
      <div>
        {selected.data ? <Builder timetable={selected.data} onChanged={() => { selected.reload(); list.reload(); }} />
          : <Card><p className="text-sm text-[var(--text-muted)]">Select a timetable.</p></Card>}
      </div>
    </div>
  );
}

function SubstitutionsTab() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [date, setDate] = useState(todayISO());
  const subs = useLoad(() => timetableApi.substitutions(date), [date]);
  const approved = useLoad(() => timetableApi.list({ status: "APPROVED" }), []);
  const faculty = useLoad(() => (can("user.view") ? Promise.all([usersApi.list({ role: "FACULTY" }), usersApi.list({ role: "HOD" })]).then(([a, b]) => [...a, ...b]) : Promise.resolve([])), []);
  const [ttId, setTtId] = useState("");
  const tt = useLoad(() => (ttId ? timetableApi.get(ttId) : Promise.resolve(null)), [ttId]);
  const [form, setForm] = useState({ entryId: "", substituteId: "", reason: "" });
  const [error, setError] = useState(null);
  const weekday = DAYS[(new Date(date + "T00:00:00").getDay() + 6) % 7];
  const entryOptions = (tt.data?.entries || []).filter((e) => e.day === weekday)
    .map((e) => ({ value: e.id, label: `P${e.slotNo} · ${e.subjectCode} · ${e.facultyName} · ${e.room}` }));

  const submit = async () => {
    setError(null);
    if (!form.entryId || !form.substituteId) return setError({ message: "Choose the period and the substitute" });
    try {
      await timetableApi.substitute({ entryId: Number(form.entryId), date, substituteId: Number(form.substituteId), reason: form.reason });
      showToast("Substitute assigned – they have been notified", "success");
      setForm({ entryId: "", substituteId: "", reason: "" });
      subs.reload();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="space-y-5">
      {can("substitution.manage") && (
        <Card title="Assign a substitute" subtitle="For one day only. The substitute must be free during that period.">
          <ErrorBox error={error} />
          <div className="grid gap-3 sm:grid-cols-5">
            <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Class timetable"><Select placeholder="Select" value={ttId} onChange={(e) => setTtId(e.target.value)} options={(approved.data || []).map((t) => ({ value: t.id, label: t.classCode }))} /></Field>
            <Field label={`Period (${weekday.slice(0, 3)})`}><Select placeholder={entryOptions.length ? "Select" : "No periods that day"} value={form.entryId} onChange={(e) => setForm((f) => ({ ...f, entryId: e.target.value }))} options={entryOptions} /></Field>
            <Field label="Substitute"><Select placeholder="Select" value={form.substituteId} onChange={(e) => setForm((f) => ({ ...f, substituteId: e.target.value }))} options={(faculty.data || []).filter((u) => u.status === "ACTIVE").map((u) => ({ value: u.id, label: u.name }))} /></Field>
            <Field label="Reason"><Input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></Field>
          </div>
          <Button className="mt-3" onClick={submit}>Assign</Button>
        </Card>
      )}
      <Card title={`Substitutions on ${date}`} actions={!can("substitution.manage") && <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />}>
        <Table columns={[
          { key: "slotNo", header: "Period", render: (s) => `P${s.slotNo}` }, { key: "classCode", header: "Class" }, { key: "subjectCode", header: "Subject" },
          { key: "originalFaculty", header: "Original" }, { key: "substitute", header: "Substitute" }, { key: "reason", header: "Reason" },
          { key: "x", header: "", render: (s) => can("substitution.manage") && <Button variant="secondary" onClick={() => timetableApi.removeSubstitution(s.id).then(subs.reload).catch((e) => showToast(e.message, "error"))}><Trash2 className="w-3.5 h-3.5" /></Button> },
        ]} rows={subs.data} empty="No substitutions." />
      </Card>
    </div>
  );
}

export function TimetablePage() {
  const [tab, setTab] = useState("timetables");
  return (
    <div>
      <PageHeader title="Timetable" description="HOD builds the grid → submits → Principal approves → published to faculty and students." />
      <Tabs tabs={[{ id: "timetables", label: "Class timetables" }, { id: "subs", label: "Substitutions" }]} active={tab} onChange={setTab} />
      {tab === "timetables" ? <TimetablesTab /> : <SubstitutionsTab />}
    </div>
  );
}
