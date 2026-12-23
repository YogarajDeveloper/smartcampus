import { Navigate, Route, Routes } from "react-router-dom";
import { ToastContainer } from "../components/common/Overlays";
import { AppLayout } from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { AIAssistantPage } from "../pages/AIAssistant/AIAssistantPage";
import { AttendancePage } from "../pages/Attendance/AttendancePage";
import { AuditPage } from "../pages/Audit/AuditPage";
import { VerifyAccountPage } from "../pages/Auth/VerifyAccountPage";
import { DashboardPage } from "../pages/Dashboard/DashboardPage";
import { LeavesPage } from "../pages/Leaves/LeavesPage";
import { LoginPage } from "../pages/Login/LoginPage";
import { MyAttendancePage } from "../pages/MyAttendance/MyAttendancePage";
import { MyTimetablePage } from "../pages/MyTimetable/MyTimetablePage";
import { ProfilePage } from "../pages/Profile/ProfilePage";
import { ReportsPage } from "../pages/Reports/ReportsPage";
import { RolesPage } from "../pages/Roles/RolesPage";
import { SettingsPage } from "../pages/Settings/SettingsPage";
import { SetupPage } from "../pages/Setup/SetupPage";
import { StudentsPage } from "../pages/Students/StudentsPage";
import { TimetablePage } from "../pages/Timetable/TimetablePage";
import { UsersPage } from "../pages/Users/UsersPage";

/**
 * Route -> permissions (any of). The same list drives the sidebar.
 * This only hides UI; the backend enforces every permission and department scope.
 */
export const ROUTE_PERMISSIONS = {
  "/users": ["user.view"],
  "/roles": ["role.view"],
  "/setup": ["department.view", "class.manage", "subject.manage", "academic_year.manage"],
  "/students": ["user.view", "attendance.mark"],
  "/timetable": ["timetable.view", "timetable.edit", "timetable.approve"],
  "/my-timetable": ["timetable.view_own"],
  "/attendance": ["attendance.mark", "attendance.view_report"],
  "/my-attendance": ["attendance.view_own"],
  "/leaves": ["leave.apply", "leave.approve", "attendance.view_own"],
  "/reports": ["attendance.view_report"],
  "/audit": ["audit.view"],
};

function ProtectedShell() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

function Guard({ path, children }) {
  const { canAny } = useAuth();
  const perms = ROUTE_PERMISSIONS[path];
  if (perms && !canAny(...perms)) return <Navigate to="/dashboard" replace />;
  return children;
}

function ProtectedFullPage({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}<ToastContainer /></>;
}

const PAGES = {
  "/users": UsersPage,
  "/roles": RolesPage,
  "/setup": SetupPage,
  "/students": StudentsPage,
  "/timetable": TimetablePage,
  "/my-timetable": MyTimetablePage,
  "/attendance": AttendancePage,
  "/my-attendance": MyAttendancePage,
  "/leaves": LeavesPage,
  "/reports": ReportsPage,
  "/audit": AuditPage,
};

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/activate" element={<VerifyAccountPage />} />
      <Route path="/verify" element={<VerifyAccountPage />} />
      <Route path="/ai-assistant" element={<ProtectedFullPage><AIAssistantPage /></ProtectedFullPage>} />

      <Route element={<ProtectedShell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        {Object.entries(PAGES).map(([path, Page]) => (
          <Route key={path} path={path} element={<Guard path={path}><Page /></Guard>} />
        ))}
        <Route path="/departments" element={<Navigate to="/setup" replace />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
