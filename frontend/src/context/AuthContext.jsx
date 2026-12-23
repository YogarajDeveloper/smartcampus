import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getTokens, onTokensChange, setTokens } from "../services/apiClient";
import { authApi } from "../services/campusApi";

const USER_KEY = "smartcampus_auth_user_v2";

function initialsOf(name = "") {
  return (
    name
      .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "U"
  );
}

function toSessionUser(me) {
  if (!me) return null;
  return {
    ...me,
    roleName: me.role,
    role: me.roleDisplayName || me.role,
    department: me.departmentName || "",
    initials: initialsOf(me.name),
  };
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return getTokens() ? JSON.parse(localStorage.getItem(USER_KEY)) : null;
    } catch {
      return null;
    }
  });

  const persist = useCallback((u) => {
    setUser(u);
    try {
      if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // A failed refresh clears tokens -> log out everywhere.
  useEffect(() => onTokensChange((t) => !t && persist(null)), [persist]);

  // Re-sync permissions on load (role permissions may have changed server-side).
  useEffect(() => {
    if (!getTokens()) return;
    authApi.me().then((me) => persist(toSessionUser(me))).catch(() => {});
  }, [persist]);

  const login = async (email, password) => {
    try {
      const res = await authApi.login((email ?? "").trim(), password ?? "");
      setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
      persist(toSessionUser(res.user));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || "Authentication failed." };
    }
  };

  const logout = async () => {
    const t = getTokens();
    setTokens(null);
    persist(null);
    if (t?.refreshToken) authApi.logout(t.refreshToken).catch(() => {});
  };

  const refreshMe = useCallback(async () => {
    const me = await authApi.me();
    persist(toSessionUser(me));
  }, [persist]);

  /** Permission check mirrors the backend; the backend still enforces scope on every call. */
  const can = useCallback((perm) => !!user?.permissions?.includes(perm), [user]);
  const canAny = useCallback((...perms) => perms.some((p) => user?.permissions?.includes(p)), [user]);

  const updateProfile = (patch) => persist(user ? { ...user, ...patch } : user);

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, login, logout, can, canAny, refreshMe, updateProfile }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, can, canAny, refreshMe]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
