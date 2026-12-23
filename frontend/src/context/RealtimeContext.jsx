import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { API_BASE_URL, getTokens } from "../services/apiClient";
import { miscApi } from "../services/campusApi";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

/**
 * Live updates over Server-Sent Events.
 * - "notification": pushed to the user's room; shown as a toast and in the bell.
 * - "attendance.updated" / "timetable.updated": pages subscribe and refetch.
 */
const RealtimeContext = createContext(null);

export function RealtimeProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const handlers = useRef(new Map());

  const loadNotifications = useCallback(async () => {
    try {
      const res = await miscApi.notifications();
      setNotifications(res.items || []);
      setUnread(res.unread || 0);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    loadNotifications();
    let es;
    let retry;
    let closed = false;
    const connect = () => {
      const token = getTokens()?.accessToken;
      if (!token || closed) return;
      es = new EventSource(`${API_BASE_URL}/api/realtime/stream?access_token=${encodeURIComponent(token)}`);
      es.addEventListener("connected", () => setConnected(true));
      es.addEventListener("notification", (e) => {
        const n = JSON.parse(e.data);
        setNotifications((prev) => [n, ...prev].slice(0, 50));
        setUnread((u) => u + 1);
        showToast(n.title, n.type.includes("SHORTAGE") || n.type.includes("ABSENT") || n.type.includes("REJECT") ? "warning" : "info", n.message);
      });
      ["attendance.updated", "timetable.updated"].forEach((evt) =>
        es.addEventListener(evt, (e) => {
          const data = JSON.parse(e.data);
          (handlers.current.get(evt) || new Set()).forEach((h) => h(data));
        })
      );
      es.onerror = () => {
        setConnected(false);
        es.close();
        // Access token may have expired: reconnect after a pause (apiClient refreshes on the next call).
        retry = setTimeout(() => miscApi.notifications().catch(() => {}).finally(connect), 5000);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      es?.close();
      setConnected(false);
    };
  }, [isAuthenticated, loadNotifications, showToast]);

  const subscribe = useCallback((event, handler) => {
    if (!handlers.current.has(event)) handlers.current.set(event, new Set());
    handlers.current.get(event).add(handler);
    return () => handlers.current.get(event)?.delete(handler);
  }, []);

  const markAllRead = async () => {
    await miscApi.readAll();
    setUnread(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <RealtimeContext.Provider value={{ notifications, unread, connected, subscribe, markAllRead, reload: loadNotifications }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  return useContext(RealtimeContext);
}

/** Refetch when a live event arrives. */
export function useLiveEvent(event, handler) {
  const rt = useRealtime();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => rt?.subscribe(event, (d) => ref.current(d)), [rt, event]);
}
