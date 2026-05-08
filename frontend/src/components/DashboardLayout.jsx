import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/button";
import {
  House, ChalkboardTeacher, Books, Calendar, ClipboardText, Robot,
  Student, SignOut, GraduationCap, UsersThree, UserCircleGear, Buildings,
  Megaphone, Newspaper, ArrowsLeftRight, Bell, FileArrowUp, ShieldCheck,
} from "@phosphor-icons/react";
import api from "../lib/api";

const NAV = {
  admin: [
    { to: "/admin", label: "الرئيسية", icon: House, end: true },
    { to: "/admin/students", label: "الطلاب", icon: Student },
    { to: "/admin/parents", label: "أولياء الأمور", icon: UserCircleGear },
    { to: "/admin/teachers", label: "المعلمون", icon: ChalkboardTeacher },
    { to: "/admin/staff-roles", label: "الإدارة (وكيل/موجه)", icon: ShieldCheck },
    { to: "/admin/classes", label: "الفصول", icon: UsersThree },
    { to: "/admin/subjects", label: "المواد", icon: Books },
    { to: "/admin/schedule", label: "الجدول", icon: Calendar },
    { to: "/admin/imports", label: "استيراد Excel", icon: FileArrowUp },
    { to: "/admin/news", label: "الأخبار والأنشطة", icon: Newspaper },
    { to: "/admin/school", label: "بيانات المدرسة", icon: Buildings },
  ],
  teacher: [
    { to: "/teacher", label: "الرئيسية", icon: House, end: true },
    { to: "/teacher/attendance", label: "تحضير الطلاب", icon: ClipboardText },
    { to: "/teacher/follow-up", label: "سجل المتابعة", icon: Megaphone },
    { to: "/teacher/transfers", label: "التحويلات", icon: ArrowsLeftRight },
    { to: "/teacher/assistant", label: "المساعد الذكي", icon: Robot },
  ],
  parent: [
    { to: "/parent", label: "الرئيسية", icon: House, end: true },
  ],
  vice_principal: [
    { to: "/vice-principal", label: "الرئيسية", icon: House, end: true },
    { to: "/vice-principal/transfers", label: "التحويلات", icon: ArrowsLeftRight },
  ],
  counselor: [
    { to: "/counselor", label: "الرئيسية", icon: House, end: true },
    { to: "/counselor/transfers", label: "التحويلات", icon: ArrowsLeftRight },
  ],
  activity_leader: [
    { to: "/activity", label: "الرئيسية", icon: House, end: true },
    { to: "/activity/news", label: "الأخبار والأنشطة", icon: Newspaper },
  ],
};

const ROLE_LABEL = {
  admin: "مدير", teacher: "معلم", parent: "ولي أمر",
  vice_principal: "وكيل المدرسة", counselor: "موجه طلابي", activity_leader: "رائد النشاط",
};

export default function DashboardLayout({ role }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const items = NAV[role] || [];
  const [notifs, setNotifs] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadNotifs = async () => {
    try { const { data } = await api.get("/notifications/me"); setNotifs(data); } catch {}
  };
  useEffect(() => {
    loadNotifs();
    const t = setInterval(loadNotifs, 30000);
    return () => clearInterval(t);
  }, []);

  const unread = notifs.filter((n) => !n.read).length;

  const markAll = async () => { await api.post("/notifications/read-all"); loadNotifs(); };

  const handleLogout = async () => { await logout(); nav("/login"); };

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
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen((v) => !v)} className="relative" data-testid="notif-btn">
                <Bell size={18} weight={unread ? "fill" : "regular"} />
                {unread > 0 && <span className="absolute -top-1 -right-1 bg-[#E63946] text-white text-[10px] rounded-full w-5 h-5 flex items-center justify-center font-bold">{unread}</span>}
              </Button>
              <div className="md:hidden">
                <Button variant="outline" size="sm" onClick={handleLogout} data-testid="logout-btn-mobile">خروج</Button>
              </div>
            </div>
          </div>
        </header>
        <main className="p-6 flex-1" data-testid="main-content">
          <Outlet />
        </main>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex" onClick={() => setDrawerOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div className="relative ms-auto w-full max-w-sm bg-white h-full overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid="notif-drawer">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="font-heading font-bold">الإشعارات</div>
              <div className="flex gap-1">
                {unread > 0 && <Button size="sm" variant="ghost" onClick={markAll}>تعليم الكل كمقروء</Button>}
                <Button size="icon" variant="ghost" onClick={() => setDrawerOpen(false)}>×</Button>
              </div>
            </div>
            <div className="p-4 space-y-2">
              {notifs.length === 0 && <div className="text-sm text-slate-400 text-center py-8">لا توجد إشعارات</div>}
              {notifs.map((n) => (
                <div key={n.id} className={`p-3 rounded-md border ${n.read ? "bg-slate-50 border-slate-200" : "bg-[#0A2540]/5 border-[#0A2540]/30"}`}>
                  <div className="font-bold text-sm">{n.title}</div>
                  <div className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</div>
                  <div className="text-[10px] text-slate-400 mt-2">{new Date(n.created_at).toLocaleString("ar")}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
