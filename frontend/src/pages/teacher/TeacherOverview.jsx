import { useEffect, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { ClipboardText, GraduationCap, Robot, Users } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

export default function TeacherOverview() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    Promise.all([api.get("/classes"), api.get("/students")])
      .then(([c, s]) => { setClasses(c.data); setStudents(s.data); });
  }, []);

  const cards = [
    { label: "الفصول", v: classes.length, icon: Users, c: "#0A2540", to: "/teacher/attendance" },
    { label: "الطلاب", v: students.length, icon: GraduationCap, c: "#E63946", to: "/teacher/grades" },
    { label: "تسجيل الحضور", v: "→", icon: ClipboardText, c: "#2A9D8F", to: "/teacher/attendance" },
    { label: "المساعد الذكي", v: "→", icon: Robot, c: "#F4A261", to: "/teacher/assistant" },
  ];

  return (
    <div className="space-y-6" data-testid="teacher-overview">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">مرحباً</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">{user?.name}</h1>
        <p className="text-sm text-slate-500 mt-2">من هنا يمكنك تسجيل الحضور وإدخال الدرجات وطلب مساعدة الذكاء الاصطناعي</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const I = c.icon;
          return (
            <Link key={c.label} to={c.to} className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-md hover:-translate-y-0.5 transition-all" data-testid={`teacher-card-${c.label}`}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-widest font-bold text-slate-500">{c.label}</span>
                <I size={20} weight="duotone" color={c.c} />
              </div>
              <div className="font-heading text-3xl font-black" style={{ color: c.c }}>{c.v}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
