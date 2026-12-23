import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Bot,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileBarChart,
  GraduationCap,
  History,
  LayoutGrid,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ROUTE_PERMISSIONS } from "../../routes/AppRoutes";
export function AppSidebar({ collapsed, mobileOpen, onCloseMobile }) {
  const { user, canAny } = useAuth();
  const location = useLocation();
  const allowed = (item) => !ROUTE_PERMISSIONS[item.path] || canAny(...ROUTE_PERMISSIONS[item.path]);
  const groups = [
    {
      id: "administration",
      label: "Administration",
      icon: <Shield className="w-4 h-4" />,
      defaultOpen: true,
      items: [
        { label: "User Management", path: "/users", icon: <Users className="w-4 h-4" /> },
        { label: "Roles & Permissions", path: "/roles", icon: <ShieldCheck className="w-4 h-4" /> },
        { label: "Academic Setup", path: "/setup", icon: <SlidersHorizontal className="w-4 h-4" /> },
        { label: "Audit Log", path: "/audit", icon: <History className="w-4 h-4" /> },
      ]
    },
    {
      id: "academics",
      label: "Academics",
      icon: <GraduationCap className="w-4 h-4" />,
      defaultOpen: true,
      items: [
        { label: "Timetable", path: "/timetable", icon: <CalendarDays className="w-4 h-4" /> },
        { label: "My Timetable", path: "/my-timetable", icon: <CalendarClock className="w-4 h-4" /> },
        { label: "Attendance", path: "/attendance", icon: <CalendarCheck className="w-4 h-4" /> },
        { label: "My Attendance", path: "/my-attendance", icon: <UserCheck className="w-4 h-4" /> },
        { label: "Leave & OD", path: "/leaves", icon: <ClipboardList className="w-4 h-4" /> },
        { label: "Students", path: "/students", icon: <GraduationCap className="w-4 h-4" /> },
        { label: "Reports", path: "/reports", icon: <FileBarChart className="w-4 h-4" /> },
      ]
    }
  ].map((g) => ({ ...g, items: g.items.filter(allowed) })).filter((g) => g.items.length > 0);
  const [openGroups, setOpenGroups] = useState(() => {
    const initial = {};
    groups.forEach((g) => {
      initial[g.id] = !!g.defaultOpen;
    });
    return initial;
  });
  useEffect(() => {
    const matching = groups.find((g) => g.items.some((i) => location.pathname.startsWith(i.path)));
    if (matching && !openGroups[matching.id]) {
      setOpenGroups((prev) => ({ ...prev, [matching.id]: true }));
    }
  }, [location.pathname]);
  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const renderNavItem = (item, indented = false) => <NavLink
    key={item.path}
    to={item.path}
    onClick={onCloseMobile}
    title={item.label}
    className={({ isActive }) => `group relative flex items-center transition-colors duration-150 whitespace-nowrap border ${collapsed ? isActive ? "justify-center p-2 rounded-xl glass-nav-pill-active text-white mx-auto w-11 h-11" : "justify-center p-2 rounded-xl border-transparent text-slate-300/80 hover:text-white hover:bg-white/[0.06] mx-auto w-11 h-11" : isActive ? `gap-3.5 py-2 px-3 rounded-xl glass-nav-pill-active text-white ${indented ? "ml-3.5" : ""}` : `gap-3.5 py-2 px-3 rounded-xl border-transparent text-slate-300/90 hover:text-white hover:bg-white/[0.06] ${indented ? "ml-3.5" : ""}`}`}
  >
    {({ isActive }) => <>
      {isActive ? <span
        className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
        style={{ backgroundColor: "var(--accent)" }}
      >
        {item.icon}
      </span> : <span className="w-7 h-7 rounded-lg glass-icon-muted flex items-center justify-center text-slate-300 group-hover:text-white shrink-0 transition-colors">
        {item.icon}
      </span>}

      {!collapsed && <span className={`flex-1 truncate text-[13.5px] ${isActive ? "font-semibold text-white" : "font-medium"}`}>
        {item.label}
      </span>}
    </>}
  </NavLink>;
  const sidebarBody = <div className="flex flex-col h-full text-slate-200 select-none glass-sidebar-panel rounded-[22px] overflow-hidden">
    {
      /* Centered Brand Lockup */
    }
    <div className="relative flex items-center justify-center px-5 pt-6 pb-5 shrink-0">
      <NavLink
        to="/dashboard"
        className="flex items-center justify-center gap-3 min-w-0 group"
        onClick={onCloseMobile}
      >
        <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 36 36" className="w-8 h-8" fill="none" aria-hidden="true">
            <path
              d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
              stroke="var(--accent)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M18 8.5L26.2 13.25V22.75L18 27.5L9.8 22.75V13.25L18 8.5Z"
              stroke="rgba(255,255,255,0.75)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="18" cy="18" r="3" fill="var(--accent)" />
          </svg>
        </div>
        {!collapsed && <span className="font-display font-bold text-[15px] tracking-[0.2em] text-white uppercase truncate">
          SMARTCAMPUS
        </span>}
      </NavLink>

      {mobileOpen && <button
        type="button"
        onClick={onCloseMobile}
        className="lg:hidden absolute right-3.5 top-5 p-1.5 rounded-full text-slate-300 hover:bg-white/10"
        aria-label="Close navigation menu"
      >
        <X className="w-4 h-4" />
      </button>}
    </div>

    {
      /* Scrollable Navigation: Dashboard, AI Assistant, Administration, Academics */
    }
    <nav className="flex-1 overflow-y-auto sidebar-scroll px-3.5 pb-4 space-y-2.5">
      <div className="space-y-1.5">
        {renderNavItem({ label: "Dashboard", path: "/dashboard", icon: <LayoutGrid className="w-4 h-4" /> })}
        {renderNavItem({ label: "AI Assistant", path: "/ai-assistant", icon: <Bot className="w-4 h-4" /> })}
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-white/12 to-transparent my-3" />

      <div className="space-y-2">
        {groups.map((group) => {
          const isOpen = collapsed ? true : openGroups[group.id];
          const hasActiveChild = group.items.some((i) => location.pathname.startsWith(i.path));
          return <div key={group.id} className="space-y-1">
            {!collapsed && <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors ${hasActiveChild ? "text-white" : "text-slate-200/90 hover:text-white hover:bg-white/[0.05]"}`}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <span className="w-7 h-7 rounded-lg glass-icon-muted flex items-center justify-center text-slate-300 shrink-0">
                  {group.icon}
                </span>
                <span className="truncate">{group.label}</span>
              </span>
              {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
            </button>}

            {isOpen && <div className="space-y-1 py-0.5">
              {group.items.map((item) => renderNavItem(item, !collapsed))}
            </div>}
          </div>;
        })}
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-white/12 to-transparent my-3" />

      <div className="space-y-1.5">
        {renderNavItem({ label: "Settings", path: "/settings", icon: <Settings className="w-4 h-4" /> })}
      </div>
    </nav>

    {
      /* Compact User Profile Footer */
    }
    <div className="p-3.5 border-t border-white/[0.08] shrink-0">
      <div
        className={`flex items-center gap-3 p-2 rounded-2xl bg-white/[0.05] border border-white/[0.09] ${collapsed ? "justify-center p-1.5" : ""}`}
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
          style={{
            backgroundColor: "var(--accent)",
            boxShadow: "0 0 12px var(--accent-ring)"
          }}
        >
          {user?.initials || "U"}
        </div>
        {!collapsed && <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white truncate">{user?.name || "Administrator"}</p>
          <p className="text-[11px] text-slate-400 truncate">{user?.role || ""}</p>
        </div>}
      </div>
    </div>
  </div>;
  return <>
    <aside
      className={`hidden lg:block shrink-0 transition-[width] duration-200 h-full py-2.5 pl-2.5 ${collapsed ? "w-[92px]" : "w-[280px]"}`}
    >
      {sidebarBody}
    </aside>

    {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden flex p-2.5">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px]" onClick={onCloseMobile} />
      <div className="relative w-[280px] max-w-[88vw] h-full z-10">{sidebarBody}</div>
    </div>}
  </>;
}
