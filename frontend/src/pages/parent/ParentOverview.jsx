import { useEffect, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { Student, ThumbsUp, ThumbsDown, Newspaper, Bell } from "@phosphor-icons/react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

export default function ParentOverview() {
  const { user } = useAuth();
  const [children, setChildren] = useState([]);
  const [records, setRecords] = useState([]);
  const [news, setNews] = useState([]);
  const [notifs, setNotifs] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/parents/me/children"),
      api.get("/student-records"),
      api.get("/news"),
      api.get("/notifications/me"),
    ]).then(([c, r, n, no]) => { setChildren(c.data); setRecords(r.data); setNews(n.data); setNotifs(no.data); });
  }, []);

  const positive = records.filter((r) => r.kind === "behavior_positive" || r.kind === "motivational").length;
  const negative = records.filter((r) => r.kind === "behavior_negative").length;
  const homework = records.filter((r) => r.kind === "homework").length;

  const childStats = children.map((ch) => {
    const rs = records.filter((r) => r.student_id === ch.id);
    const points = rs.reduce((acc, r) => acc + (r.points || 0), 0);
    return { name: ch.name, points, records: rs.length };
  });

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
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="الأبناء" value={children.length} icon={Student} c="#0A2540" />
            <StatCard label="نقاط إيجابية" value={positive} icon={ThumbsUp} c="#2A9D8F" />
            <StatCard label="ملاحظات" value={negative} icon={ThumbsDown} c="#E63946" />
            <StatCard label="إشعارات" value={notifs.filter((n) => !n.read).length} icon={Bell} c="#F4A261" />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6">
              <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-1">مقارنة الأداء</div>
              <h3 className="font-heading text-lg font-bold mb-4">نقاط الأبناء</h3>
              <div className="h-64">
                {childStats.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">لا توجد بيانات بعد</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={childStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ direction: "rtl", border: "1px solid #e2e8f0", borderRadius: 8 }} />
                      <Bar dataKey="points" fill="#0A2540" radius={[4, 4, 0, 0]} name="النقاط" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">آخر السجلات</div>
              <ul className="space-y-2 text-sm max-h-60 overflow-y-auto">
                {records.length === 0 && <li className="text-slate-400 text-center py-6">لا توجد سجلات</li>}
                {records.slice(0, 8).map((r) => (
                  <li key={r.id} className="border-b border-slate-100 pb-2">
                    <div className="font-bold">{r.title}</div>
                    {r.notes && <div className="text-xs text-slate-500">{r.notes}</div>}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <Newspaper size={18} weight="duotone" color="#0A2540" />
              <h3 className="font-heading font-bold">أخبار المدرسة</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {news.length === 0 && <div className="md:col-span-2 text-sm text-slate-400 text-center py-6">لا توجد أخبار بعد</div>}
              {news.slice(0, 4).map((n) => (
                <div key={n.id} className="border border-slate-200 rounded-md p-4">
                  <div className="font-bold mb-1">{n.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{n.body}</p>
                  <div className="text-[10px] text-slate-400 mt-2">{new Date(n.created_at).toLocaleDateString("ar")}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: I, c }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs uppercase tracking-widest font-bold text-slate-500">{label}</span>
        <I size={20} weight="duotone" color={c} />
      </div>
      <div className="font-heading text-4xl font-black" style={{ color: c }}>{value}</div>
    </div>
  );
}
