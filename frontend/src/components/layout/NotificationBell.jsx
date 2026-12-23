import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useRealtime } from "../../context/RealtimeContext";

/** Live notification bell fed by the SSE stream. */
export function NotificationBell() {
  const rt = useRealtime();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  if (!rt) return null;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Notifications" onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--canvas-bg)]">
        <Bell className="w-[18px] h-[18px]" />
        {rt.unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
            {rt.unread > 99 ? "99+" : rt.unread}
          </span>
        )}
        <span className={`absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full ${rt.connected ? "bg-emerald-500" : "bg-slate-400"}`} title={rt.connected ? "Live" : "Offline"} />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-[70vh] overflow-y-auto bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--card-border)]">
            <span className="text-sm font-bold text-[var(--text-primary)]">Notifications</span>
            {rt.unread > 0 && <button type="button" onClick={rt.markAllRead} className="text-xs text-[var(--accent)] hover:underline">Mark all read</button>}
          </div>
          {rt.notifications.length === 0 && <p className="px-4 py-6 text-sm text-center text-[var(--text-muted)]">You're all caught up.</p>}
          {rt.notifications.map((n) => (
            <div key={n.id} className={`px-4 py-3 border-b border-[var(--card-border)] last:border-0 ${n.read ? "" : "bg-[var(--accent-soft)]/40"}`}>
              <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{n.message}</p>
              <p className="text-[10px] text-[var(--text-muted)] mt-1">{new Date(n.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
