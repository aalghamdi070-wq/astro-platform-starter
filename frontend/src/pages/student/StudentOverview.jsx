import { useEffect, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { GraduationCap, ClipboardText, Calendar } from "@phosphor-icons/react";

export default function StudentOverview() {
  const { user } = useAuth();
  const [grades, setGrades] = useState([]);
  const [subjects, setSubjects] = useState([]);

  useEffect(() => {
    Promise.all([api.get("/grades"), api.get("/subjects")])
      .then(([g, s]) => { setGrades(g.data); setSubjects(s.data); });
  }, []);

  const subName = (id) => subjects.find((s) => s.id === id)?.name || "—";
  const avg = grades.length
    ? Math.round(grades.reduce((acc, g) => acc + (g.score / g.max_score) * 100, 0) / grades.length)
    : 0;

  return (
    <div className="space-y-6" data-testid="student-overview">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">مرحباً</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">{user?.name}</h1>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-widest font-bold text-slate-500">المعدل العام</span>
            <GraduationCap size={20} weight="duotone" color="#0A2540" />
          </div>
          <div className="font-heading text-4xl font-black" style={{ color: avg >= 50 ? "#2A9D8F" : "#E63946" }}>{avg}%</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-widest font-bold text-slate-500">عدد الاختبارات</span>
            <ClipboardText size={20} weight="duotone" color="#E63946" />
          </div>
          <div className="font-heading text-4xl font-black text-[#E63946]">{grades.length}</div>
        </div>
        <div className="bg-[#0A2540] text-white rounded-lg p-5 relative overflow-hidden">
          <div className="absolute inset-0 grain opacity-30" />
          <div className="relative">
            <div className="text-xs uppercase tracking-widest font-bold text-slate-300 mb-3">نصيحة</div>
            <div className="font-heading text-lg font-bold leading-snug">استمر في المراجعة اليومية لتحسين أدائك</div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <Calendar size={18} weight="duotone" color="#0A2540" />
          <h3 className="font-heading font-bold">درجاتي الأخيرة</h3>
        </div>
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr><th className="p-3 text-start font-bold">المادة</th><th className="p-3 text-start font-bold">الاختبار</th><th className="p-3 text-start font-bold">الدرجة</th><th className="p-3 text-start font-bold">الفصل</th></tr>
          </thead>
          <tbody>
            {grades.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">لا توجد درجات بعد</td></tr>}
            {grades.map((g) => {
              const pct = Math.round((g.score / g.max_score) * 100);
              return (
                <tr key={g.id} className="border-b border-slate-100">
                  <td className="p-3 font-medium">{subName(g.subject_id)}</td>
                  <td className="p-3">{g.exam_name}</td>
                  <td className="p-3"><span className="font-bold" style={{ color: pct >= 50 ? "#2A9D8F" : "#E63946" }}>{g.score}</span><span className="text-slate-500"> / {g.max_score}</span></td>
                  <td className="p-3">{g.term}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
