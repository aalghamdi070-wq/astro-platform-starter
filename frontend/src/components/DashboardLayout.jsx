import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/button";
import {
  House, ChalkboardTeacher, Books, Calendar, ChartLine,
  ClipboardText, Robot, Student, SignOut, GraduationCap, UsersThree,
  UserCircleGear, Buildings,
} from "@phosphor-icons/react";

const NAV = {
  admin: [
    { to: "/admin", label: "الرئيسية", icon: House, end: true },
    { to: "/admin/students", label: "الطلاب", icon: Student },
    { to: "/admin/parents", label: "أولياء الأمور", icon: UserCircleGear },
    { to: "/admin/teachers", label: "المعلمون", icon: ChalkboardTeacher },
    { to: "/admin/classes", label: "الفصول", icon: UsersThree },
    { to: "/admin/subjects", label: "المواد", icon: Books },
    { to: "/admin/schedule", label: "الجدول", icon: Calendar },
    { to: "/admin/ai-reports", label: "تقارير ذكية", icon: ChartLine },
    { to: "/admin/school", label: "بيانات المدرسة", icon: Buildings },
  ],
  teacher: [
    { to: "/teacher", label: "الرئيسية", icon: House, end: true },
    { to: "/teacher/attendance", label: "الحضور", icon: ClipboardText },
    { to: "/teacher/grades", label: "الدرجات", icon: GraduationCap },
    { to: "/teacher/assistant", label: "المساعد الذكي", icon: Robot },
  ],
  parent: [
    { to: "/parent", label: "الرئيسية", icon: House, end: true },
  ],
};

const ROLE_LABEL = { admin: "مدير", teacher: "معلم", parent: "ولي أمر" };

export default function DashboardLayout({ role }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const items = NAV[role] || [];

  const handleLogout = async () => {
    await logout();
    nav("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex" data-testid={`${role}-layout`}>
      <aside className="w-64 bg-white border-l border-slate-200 hidden md:flex flex-col" data-testid="sidebar">
        <div className="p-6 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-[#0A2540] rounded-md flex items-center justify-center">
              <GraduationCap size={20} weight="fill" color="#fff" />
            </div>
            <div className="min-w-0">
              <div className="font-heading font-black text-base leading-tight truncate">{user?.school_name || "المدرسة"}</div>
              <div className="text-xs text-slate-500">{ROLE_LABEL[role]}</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                data-testid={`nav-${it.to.split("/").pop() || "home"}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                    isActive ? "nav-active" : "text-slate-700 hover:bg-slate-100"
                  }`
                }
              >
                <Icon size={18} weight="duotone" />
                <span>{it.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-medium text-sm truncate">{user?.name}</div>
              <div className="text-xs text-slate-500 truncate">{user?.email}</div>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="logout-btn" title="تسجيل خروج">
              <SignOut size={18} />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-xl font-bold tracking-tight" data-testid="page-title">لوحة التحكم</h2>
              <p className="text-xs text-slate-500 mt-0.5">مرحباً، {user?.name}</p>
            </div>
            <div className="md:hidden">
              <Button variant="outline" size="sm" onClick={handleLogout} data-testid="logout-btn-mobile">خروج</Button>
            </div>
          </div>
        </header>
        <main className="p-6 flex-1" data-testid="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
