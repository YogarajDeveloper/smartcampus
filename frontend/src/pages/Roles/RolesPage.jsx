import { useEffect, useState } from "react";
import { PageHeader } from "../../components/common/StatCard";
import { Button, Card, ErrorBox, Pill, useLoad } from "../../components/common/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { rolesApi } from "../../services/campusApi";

/** Role x permission matrix. Permissions are data: the Super Admin can change them at runtime. */
export function RolesPage() {
  const { can, refreshMe } = useAuth();
  const { showToast } = useToast();
  const roles = useLoad(() => rolesApi.list(), []);
  const perms = useLoad(() => rolesApi.permissions(), []);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState(null);
  const editable = can("role.manage");

  useEffect(() => {
    if (roles.data) setDraft(Object.fromEntries(roles.data.map((r) => [r.id, new Set(r.permissions)])));
  }, [roles.data]);

  const toggle = (roleId, code) =>
    setDraft((d) => {
      const s = new Set(d[roleId]);
      s.has(code) ? s.delete(code) : s.add(code);
      return { ...d, [roleId]: s };
    });

  const save = async (role) => {
    setSaving(role.id);
    setError(null);
    try {
      await rolesApi.update(role.id, [...draft[role.id]]);
      showToast(`${role.displayName} permissions saved`, "success");
      roles.reload();
      refreshMe();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(null);
    }
  };

  const dirty = (r) => {
    const s = draft[r.id];
    return s && (s.size !== r.permissions.length || r.permissions.some((p) => !s.has(p)));
  };

  return (
    <div>
      <PageHeader title="Roles & Permissions" description="Code checks permissions (never role names). Scope: GLOBAL = whole college, DEPARTMENT = own department, SELF = own records." />
      <ErrorBox error={roles.error || perms.error || error} />
      <Card>
        <div className="overflow-x-auto">
          <table className="text-sm min-w-full">
            <thead>
              <tr className="border-b border-[var(--card-border)]">
                <th className="text-left px-2 py-2 text-xs text-[var(--text-secondary)]">Permission</th>
                {(roles.data || []).map((r) => (
                  <th key={r.id} className="px-2 py-2 text-xs text-center text-[var(--text-secondary)] whitespace-nowrap">
                    <div>{r.displayName}</div>
                    <Pill tone={r.scope === "GLOBAL" ? "blue" : r.scope === "DEPARTMENT" ? "amber" : "slate"}>{r.scope}</Pill>
                    <div className="text-[10px] font-normal mt-0.5">{r.userCount} users</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)]">
              {(perms.data || []).map((p) => (
                <tr key={p.code}>
                  <td className="px-2 py-1.5">
                    <div className="font-mono text-xs text-[var(--text-primary)]">{p.code}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{p.description}</div>
                  </td>
                  {(roles.data || []).map((r) => (
                    <td key={r.id} className="text-center">
                      <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" disabled={!editable || !r.editable}
                        checked={!!draft[r.id]?.has(p.code)} onChange={() => toggle(r.id, p.code)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {editable && (
              <tfoot>
                <tr>
                  <td />
                  {(roles.data || []).map((r) => (
                    <td key={r.id} className="text-center py-3">
                      {r.editable && <Button disabled={!dirty(r)} loading={saving === r.id} onClick={() => save(r)}>Save</Button>}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </div>
  );
}
