import { useEffect, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { Student } from "@phosphor-icons/react";

export default function ParentOverview() {
  const { user } = useAuth();
  const [children, setChildren] = useState([]);
  const [allGrades, setAllGrades] = useState([]);
  const [subjects, setSubjects] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/parents/me/children"),
      api.get("/subjects"),
    ]).then(([c, s]) => {
      setChildren(c.data); setSubjects(s.data);
      Promise.all(c.data.map((ch) => api.get(`/grades?student_id=${ch.id}`))).then((res) => {
        const list = res.flatMap((r, i) => r.data.map((g) => ({ ...g, _student: c.data[i] })));
        setAllGrades(list);
      });
    });
  }, []);

  const subName = (id) => subjects.find((s) => s.id === id)?.name || "—";

  return (
    <div className="space-y-6" data-testid="parent-overview">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">مرحباً</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">{user?.name}</h1>
        <p className="text-sm text-slate-500 mt-2">تابع تقدم أبنائك من هنا</p>
      </div>

      {children.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <Student size={32} weight="duotone" color="#94a3b8" className="mx-auto mb-3" />
          <p className="text-sm text-slate-500">لم يتم ربط أي طالب بحسابك بعد. يرجى التواصل مع إدارة المدرسة.</p>
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {children.map((ch) => {
              const grs = allGrades.filter((g) => g._student?.id === ch.id);
              const avg = grs.length
                ? Math.round(grs.reduce((a, g) => a + (g.score / g.max_score) * 100, 0) / grs.length)
                : 0;
              return (
                <div key={ch.id} className="bg-white border border-slate-200 rounded-lg p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-[#0A2540]/5 rounded-full flex items-center justify-center">
                      <Student size={20} weight="duotone" color="#0A2540" />
                    </div>
                    <div>
                      <div className="font-heading font-bold">{ch.name}</div>
                      <div className="text-xs text-slate-500">{ch.gender}</div>
                    </div>
                  </div>
                  <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-1">المعدل العام</div>
                  <div className="font-heading text-4xl font-black" style={{ color: avg >= 50 ? "#2A9D8F" : "#E63946" }}>{avg}%</div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="font-heading font-bold">آخر الدرجات</h3>
            </div>
            <table className="w-full text-sm" dir="rtl">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr><th className="p-3 text-start font-bold">الطالب</th><th className="p-3 text-start font-bold">المادة</th><th className="p-3 text-start font-bold">الاختبار</th><th className="p-3 text-start font-bold">الدرجة</th></tr>
              </thead>
              <tbody>
                {allGrades.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">لا توجد درجات بعد</td></tr>}
                {allGrades.map((g) => {
                  const pct = Math.round((g.score / g.max_score) * 100);
                  return (
                    <tr key={g.id} className="border-b border-slate-100">
                      <td className="p-3 font-medium">{g._student?.name}</td>
                      <td className="p-3">{subName(g.subject_id)}</td>
                      <td className="p-3">{g.exam_name}</td>
                      <td className="p-3"><span className="font-bold" style={{ color: pct >= 50 ? "#2A9D8F" : "#E63946" }}>{g.score}</span><span className="text-slate-500"> / {g.max_score}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
