import { useEffect, useState } from "react";
import api from "../../lib/api";
import { motion } from "framer-motion";
import { Student, ChalkboardTeacher, UsersThree, Books, ChartLineUp } from "@phosphor-icons/react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

const COLORS = { brand: "#0A2540", accent: "#E63946", success: "#2A9D8F", warn: "#F4A261" };

export default function AdminOverview() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then(({ data }) => setStats(data)).catch(() => {});
  }, []);

  const cards = [
    { label: "الطلاب", v: stats?.students_count ?? "—", icon: Student, c: COLORS.brand },
    { label: "المعلمون", v: stats?.teachers_count ?? "—", icon: ChalkboardTeacher, c: COLORS.accent },
    { label: "الفصول", v: stats?.classes_count ?? "—", icon: UsersThree, c: COLORS.success },
    { label: "المواد", v: stats?.subjects_count ?? "—", icon: Books, c: COLORS.warn },
  ];

  const chartData = (stats?.recent_attendance || []).slice().reverse().map((a) => {
    const records = a.records || [];
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    return { date: (a.date || "").slice(5), present, absent };
  });

  return (
    <div className="space-y-6" data-testid="admin-overview">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">نظرة عامة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">لوحة الإدارة</h1>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, i) => {
          const I = c.icon;
          return (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-md hover:-translate-y-0.5 transition-all"
              data-testid={`stat-${c.label}`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-widest font-bold text-slate-500">{c.label}</span>
                <I size={20} weight="duotone" color={c.c} />
              </div>
              <div className="font-heading text-4xl font-black" style={{ color: c.c }}>{c.v}</div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="text-xs uppercase tracking-widest font-bold text-slate-500">الحضور الأخير</div>
              <h3 className="font-heading text-lg font-bold mt-1">حاضر مقابل غائب</h3>
            </div>
            <ChartLineUp size={20} color={COLORS.brand} />
          </div>
          <div className="h-64">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">لا توجد بيانات حضور بعد</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ direction: "rtl", border: "1px solid #e2e8f0", borderRadius: 8 }} />
                  <Bar dataKey="present" fill={COLORS.success} radius={[4, 4, 0, 0]} name="حاضر" />
                  <Bar dataKey="absent" fill={COLORS.accent} radius={[4, 4, 0, 0]} name="غائب" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0A2540] text-white rounded-lg p-6 relative overflow-hidden">
          <div className="absolute inset-0 grain opacity-30" />
          <div className="relative">
            <div className="text-xs uppercase tracking-widest font-bold text-slate-300 mb-2">نصيحة اليوم</div>
            <h3 className="font-heading text-2xl font-black mb-3">ابدأ بالأساسيات</h3>
            <p className="text-sm text-slate-200 leading-relaxed mb-4">
              أنشئ المواد الدراسية أولاً، ثم الفصول، ثم سجّل المعلمين والطلاب لتفعيل النظام بالكامل.
            </p>
            <div className="space-y-2 text-sm">
              <div>1. أضف المواد الدراسية</div>
              <div>2. أنشئ الفصول</div>
              <div>3. سجّل المعلمين والطلاب</div>
              <div>4. ابدأ بتسجيل الحضور والدرجات</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
