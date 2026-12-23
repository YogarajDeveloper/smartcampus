import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  HelpCircle,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { CommonInput } from "../common/FormControls";
import { NotificationBell } from "./NotificationBell";
const ROUTE_TITLES = {
  "/dashboard": { group: "Workspace", title: "Dashboard" },
  "/ai-assistant": { group: "Workspace", title: "AI Assistant" },
  "/users": { group: "Administration", title: "User Management" },
  "/roles": { group: "Administration", title: "Roles & Permissions" },
  "/setup": { group: "Administration", title: "Academic Setup" },
  "/audit": { group: "Administration", title: "Audit Log" },
  "/timetable": { group: "Academics", title: "Timetable" },
  "/my-timetable": { group: "Academics", title: "My Timetable" },
  "/attendance": { group: "Academics", title: "Attendance" },
  "/my-attendance": { group: "Academics", title: "My Attendance" },
  "/leaves": { group: "Academics", title: "Leave & OD" },
  "/students": { group: "Academics", title: "Students" },
  "/reports": { group: "Academics", title: "Reports" },
  "/settings": { group: "Settings", title: "System Settings" },
  "/profile": { group: "Account", title: "My Profile" }
};
export function AppHeader({
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  onOpenTheme
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const searchRef = useRef(null);
  const profileRef = useRef(null);
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const currentMeta = ROUTE_TITLES[location.pathname] ?? { group: "SmartCampus", title: "ERP" };
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const moduleHits = Object.entries(ROUTE_TITLES).filter(([, meta]) => meta.title.toLowerCase().includes(q) || meta.group.toLowerCase().includes(q)).slice(0, 4).map(([path, meta]) => ({ label: meta.title, sub: meta.group, path }));
    return moduleHits;
  }, [query]);
  return <header className="h-16 bg-[var(--card-bg)]/75 backdrop-blur-xl border-b border-[var(--card-border)]/80 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
      {
    /* Left: Sidebar Toggle + Breadcrumb */
  }
      <div className="flex items-center gap-3 min-w-0">
        <button
    type="button"
    onClick={onOpenMobile}
    aria-label="Open menu"
    className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)]"
  >
          <Menu className="w-5 h-5" />
        </button>
        <button
    type="button"
    onClick={onToggleCollapse}
    aria-label="Toggle sidebar"
    className="hidden lg:inline-flex p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] transition-colors"
  >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-[var(--text-muted)] truncate">{currentMeta.group}</span>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="font-semibold text-[var(--text-primary)] truncate">{currentMeta.title}</span>
        </nav>
      </div>

      {
    /* Center: Global Search */
  }
      <div ref={searchRef} className="relative hidden md:block w-full max-w-sm">
        <CommonInput
          type="text"
          size="sm"
          value={query}
          onFocus={() => setSearchOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
          }}
          placeholder="Search students, faculty, or modules..."
          leftIcon={<Search className="w-4 h-4" />}
        />
        {searchOpen && query.trim().length > 0 && <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-xl overflow-hidden z-40">
            {searchResults.length === 0 ? <p className="px-4 py-3 text-xs text-[var(--text-muted)]">No matches found for &ldquo;{query}&rdquo;</p> : <div className="divide-y divide-[var(--card-border)]">
                {searchResults.map((item, idx) => <button
    key={`${item.path}-${idx}`}
    type="button"
    onClick={() => {
      navigate(item.path);
      setQuery("");
      setSearchOpen(false);
    }}
    className="w-full text-left px-4 py-2.5 hover:bg-[var(--canvas-bg)] transition-colors"
  >
                    <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                    <p className="text-xs text-[var(--text-muted)]">{item.sub}</p>
                  </button>)}
              </div>}
          </div>}
      </div>

      {
    /* Right: Theme Customizer, Help, Profile Dropdown */
  }
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <NotificationBell />
        <button
    type="button"
    onClick={onOpenTheme}
    title="Customize Theme Colors"
    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--canvas-bg)] border border-transparent hover:border-[var(--card-border)] transition-all whitespace-nowrap shrink-0"
  >
          <Palette className="w-4 h-4 text-[var(--accent)]" />
          <span className="hidden xl:inline">Theme</span>
        </button>

        <button
    type="button"
    onClick={() => setHelpOpen((v) => !v)}
    aria-label="Help guide"
    className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--canvas-bg)] transition-colors"
  >
          <HelpCircle className="w-[18px] h-[18px]" />
        </button>

        {
    /* Profile Dropdown */
  }
        <div ref={profileRef} className="relative pl-1.5 ml-1 border-l border-[var(--card-border)]">
          <button
    type="button"
    onClick={() => setProfileOpen((v) => !v)}
    className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-[var(--canvas-bg)] transition-colors"
  >
            <div
    className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
    style={{ backgroundColor: "var(--accent)" }}
  >
              {user?.initials || "U"}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-[var(--text-primary)] max-w-[125px] truncate">
                {user?.name || "Administrator"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{user?.role || ""}</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] hidden sm:block" />
          </button>

          {profileOpen && <div className="absolute right-0 mt-2 w-56 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-xl py-1.5 z-40">
              <div className="px-4 py-2.5 border-b border-[var(--card-border)]">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{user?.name}</p>
                <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
              </div>
              <Link
    to="/profile"
    onClick={() => setProfileOpen(false)}
    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] hover:text-[var(--text-primary)]"
  >
                <UserCircle className="w-4 h-4" />
                My Profile
              </Link>
              <Link
    to="/settings"
    onClick={() => setProfileOpen(false)}
    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] hover:text-[var(--text-primary)]"
  >
                <Settings className="w-4 h-4" />
                System Settings
              </Link>
              <button
    type="button"
    onClick={() => {
      setProfileOpen(false);
      onOpenTheme();
    }}
    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] hover:text-[var(--text-primary)]"
  >
                <Palette className="w-4 h-4" />
                Color Preferences
              </button>
              <div className="my-1 border-t border-[var(--card-border)]" />
              <button
    type="button"
    onClick={() => {
      setProfileOpen(false);
      logout();
      navigate("/login");
    }}
    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
  >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>}
        </div>
      </div>

      {
    /* Quick Help Popover */
  }
      {helpOpen && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={() => setHelpOpen(false)}>
          <div
    className="w-full max-w-md bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6 shadow-2xl"
    onClick={(e) => e.stopPropagation()}
  >
            <h3 className="text-base font-bold text-[var(--text-primary)]">SmartCampus AI Quick Guide</h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>• Switch between Administration and Academics modules or open the AI Assistant from the sidebar.</li>
              <li>• Click <strong>Theme</strong> in the top bar anytime to switch color palettes, dark mode, or custom hex colors.</li>
              <li>• All student, faculty, department, user, admission, attendance, and timetable updates stay synchronized across pages.</li>
              <li>• Destructive AI operations always ask for explicit confirmation before executing.</li>
            </ul>
            <div className="mt-5 flex justify-end">
              <button
    type="button"
    onClick={() => setHelpOpen(false)}
    className="px-4 py-2 text-sm font-semibold rounded-xl text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
  >
                Got it
              </button>
            </div>
          </div>
        </div>}
    </header>;
}
