import { useMemo, useState } from "react";
import { PageHeader } from "../../components/common/StatCard";
import { Card, ErrorBox, Input, Pill, Table, useLoad } from "../../components/common/ui";
import { miscApi } from "../../services/campusApi";

/** Latest 200 audit entries (department-scoped for HODs). */
export function AuditPage() {
  const logs = useLoad(() => miscApi.audit(), []);
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (logs.data || []).filter((l) => !s || `${l.action} ${l.entityType} ${l.actorEmail} ${l.details}`.toLowerCase().includes(s));
  }, [logs.data, q]);
  return (
    <div>
      <PageHeader title="Audit Log" description="Who changed what: user lifecycle, timetable workflow, attendance edits after lock, leave decisions, permission changes." />
      <Card actions={<Input placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />}>
        <ErrorBox error={logs.error} />
        <Table columns={[
          { key: "createdAt", header: "When", render: (l) => new Date(l.createdAt).toLocaleString() },
          { key: "actorEmail", header: "Actor", render: (l) => l.actorEmail || "system" },
          { key: "action", header: "Action", render: (l) => <Pill tone={l.action.includes("AFTER_LOCK") || l.action.includes("DEACTIVATED") || l.action.includes("REJECT") ? "amber" : "slate"}>{l.action}</Pill> },
          { key: "entityType", header: "Entity", render: (l) => `${l.entityType}${l.entityId ? " #" + l.entityId : ""}` },
          { key: "details", header: "Details", render: (l) => <span className="text-xs">{l.details}</span> },
        ]} rows={rows} empty="No entries." />
      </Card>
    </div>
  );
}
