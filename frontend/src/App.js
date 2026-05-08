import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import "./App.css";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ParentRegister from "./pages/ParentRegister";
import DashboardLayout from "./components/DashboardLayout";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminStudents from "./pages/admin/Students";
import AdminTeachers from "./pages/admin/Teachers";
import AdminStaffRoles from "./pages/admin/StaffRoles";
import AdminParents from "./pages/admin/Parents";
import AdminClasses from "./pages/admin/Classes";
import AdminSubjects from "./pages/admin/Subjects";
import AdminSchedule from "./pages/admin/Schedule";
import AdminSchool from "./pages/admin/School";
import AdminImports from "./pages/admin/Imports";
import AdminNews from "./pages/admin/News";
import TeacherOverview from "./pages/teacher/TeacherOverview";
import TeacherAttendance from "./pages/teacher/Attendance";
import TeacherFollowUp from "./pages/teacher/FollowUp";
import TeacherTransfers from "./pages/teacher/Transfers";
import TeacherAssistant from "./pages/teacher/AIAssistant";
import ParentOverview from "./pages/parent/ParentOverview";
import StaffOverview from "./pages/staff/StaffOverview";
import StaffTransfers from "./pages/staff/Transfers";
import StaffNews from "./pages/staff/News";

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">جاري التحميل...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={`/${user.role}`} replace />;
  return children;
}

function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const map = {
    admin: "/admin", teacher: "/teacher", parent: "/parent",
    vice_principal: "/vice-principal", counselor: "/counselor", activity_leader: "/activity",
  };
  return <Navigate to={map[user.role] || "/login"} replace />;
}

function App() {
  useEffect(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.lang = "ar";
  }, []);
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-center" richColors closeButton dir="rtl" />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/parent-register" element={<ParentRegister />} />
            <Route path="/dashboard" element={<RoleRedirect />} />

            <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><DashboardLayout role="admin" /></ProtectedRoute>}>
              <Route index element={<AdminOverview />} />
              <Route path="students" element={<AdminStudents />} />
              <Route path="teachers" element={<AdminTeachers />} />
              <Route path="staff-roles" element={<AdminStaffRoles />} />
              <Route path="parents" element={<AdminParents />} />
              <Route path="classes" element={<AdminClasses />} />
              <Route path="subjects" element={<AdminSubjects />} />
              <Route path="schedule" element={<AdminSchedule />} />
              <Route path="imports" element={<AdminImports />} />
              <Route path="news" element={<AdminNews />} />
              <Route path="school" element={<AdminSchool />} />
            </Route>

            <Route path="/teacher" element={<ProtectedRoute roles={["teacher"]}><DashboardLayout role="teacher" /></ProtectedRoute>}>
              <Route index element={<TeacherOverview />} />
              <Route path="attendance" element={<TeacherAttendance />} />
              <Route path="follow-up" element={<TeacherFollowUp />} />
              <Route path="transfers" element={<TeacherTransfers />} />
              <Route path="assistant" element={<TeacherAssistant />} />
            </Route>

            <Route path="/parent" element={<ProtectedRoute roles={["parent"]}><DashboardLayout role="parent" /></ProtectedRoute>}>
              <Route index element={<ParentOverview />} />
            </Route>

            <Route path="/vice-principal" element={<ProtectedRoute roles={["vice_principal"]}><DashboardLayout role="vice_principal" /></ProtectedRoute>}>
              <Route index element={<StaffOverview />} />
              <Route path="transfers" element={<StaffTransfers />} />
            </Route>

            <Route path="/counselor" element={<ProtectedRoute roles={["counselor"]}><DashboardLayout role="counselor" /></ProtectedRoute>}>
              <Route index element={<StaffOverview />} />
              <Route path="transfers" element={<StaffTransfers />} />
            </Route>

            <Route path="/activity" element={<ProtectedRoute roles={["activity_leader"]}><DashboardLayout role="activity_leader" /></ProtectedRoute>}>
              <Route index element={<StaffOverview />} />
              <Route path="news" element={<StaffNews />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
