import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/lib/store";
import LoginPage, { NotFoundPage, UnauthorizedPage } from "@/pages/auth/Login";
import StaffSignupPage from "@/pages/auth/StaffSignup";
import SetPasswordPage from "@/pages/auth/SetPassword";
import AdminDashboard from "@/pages/admin/Dashboard";
import DepartmentsPage, { DepartmentDetailsPage } from "@/pages/admin/Departments";
import AdminStaffPage from "@/pages/admin/Staff";
import AdminStudentsPage from "@/pages/admin/Students";
import { AcademicYearsPage, AuditLogsPage, InstitutionSettingsPage, NotificationsPage } from "@/pages/admin/Operations";
import HodDashboard from "@/pages/hod/Dashboard";
import { HodStudentsPage, StudentFormPage } from "@/pages/hod/Students";
import { HodAllocationsPage, HodStaffPage, HodSubjectsPage } from "@/pages/hod/Academics";
import StaffDashboard from "@/pages/staff/Dashboard";
import { AttendanceHistoryPage, AttendancePage, MyClassesPage, MySubjectsPage } from "@/pages/staff/Teaching";
import { AssessmentsPage, MarksEntryPage } from "@/pages/staff/Marks";
import { AssignmentsPage, NotesPage } from "@/pages/staff/Content";
import StudentDashboard from "@/pages/student/Dashboard";
import { MyAssignmentsPage, MyAttendancePage, MyMarksPage, MyMaterialsPage, MyProfilePage } from "@/pages/student/StudentPages";
import StudentProfilePage from "@/pages/shared/StudentProfile";
import ReportsPage from "@/pages/shared/Reports";
import type { Role } from "@/types";
import type { ReactElement } from "react";

const homeForRole: Record<Role, string> = { admin: "/admin", hod: "/hod", staff: "/staff", student: "/student" };

function RequireRole({ role }: { role: Role }): ReactElement {
  const { session, isReady } = useApp();
  const location = useLocation();
  if (!isReady) return <div className="flex min-h-screen items-center justify-center bg-app text-sm text-muted">Checking your session…</div>;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (session.role !== role) return <Navigate to="/unauthorized" replace />;
  return <AppShell />;
}

function HomeRedirect() {
  const { session, isReady } = useApp();
  if (!isReady) return <div className="flex min-h-screen items-center justify-center bg-app text-sm text-muted">Checking your session…</div>;
  return <Navigate to={session ? homeForRole[session.role] : "/login"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/staff-signup" element={<StaffSignupPage />} />
      <Route path="/set-password" element={<SetPasswordPage />} />
      <Route path="/forgot-password" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route path="/admin" element={<RequireRole role="admin" />}>
        <Route index element={<AdminDashboard />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="departments/:departmentId" element={<DepartmentDetailsPage />} />
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="students" element={<AdminStudentsPage />} />
        <Route path="students/:studentId" element={<StudentProfilePage />} />
        <Route path="academic-years" element={<AcademicYearsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
        <Route path="settings" element={<InstitutionSettingsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route path="/hod" element={<RequireRole role="hod" />}>
        <Route index element={<HodDashboard />} />
        <Route path="students" element={<HodStudentsPage />} />
        <Route path="students/new" element={<StudentFormPage />} />
        <Route path="students/:studentId" element={<StudentProfilePage />} />
        <Route path="students/:studentId/edit" element={<StudentFormPage />} />
        <Route path="staff" element={<HodStaffPage />} />
        <Route path="subjects" element={<HodSubjectsPage />} />
        <Route path="subjects/new" element={<HodSubjectsPage forceCreate />} />
        <Route path="allocations" element={<HodAllocationsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route path="/staff" element={<RequireRole role="staff" />}>
        <Route index element={<StaffDashboard />} />
        <Route path="subjects" element={<MySubjectsPage />} />
        <Route path="classes" element={<MyClassesPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="attendance/history" element={<AttendanceHistoryPage />} />
        <Route path="assessments" element={<AssessmentsPage />} />
        <Route path="marks" element={<MarksEntryPage />} />
        <Route path="notes" element={<NotesPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route path="/student" element={<RequireRole role="student" />}>
        <Route index element={<StudentDashboard />} />
        <Route path="profile" element={<MyProfilePage />} />
        <Route path="attendance" element={<MyAttendancePage />} />
        <Route path="marks" element={<MyMarksPage />} />
        <Route path="assignments" element={<MyAssignmentsPage />} />
        <Route path="materials" element={<MyMaterialsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
