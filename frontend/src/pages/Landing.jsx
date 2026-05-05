import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "../components/ui/button";
import { GraduationCap, ChalkboardTeacher, ChartLineUp, Robot, Student, Users } from "@phosphor-icons/react";

export default function Landing() {
  const nav = useNavigate();
  const features = [
    { icon: Student, title: "الطلاب", desc: "إدارة كاملة لبيانات الطلاب وتسجيلهم في الفصول" },
    { icon: ChalkboardTeacher, title: "المعلمون", desc: "تنظيم فريق التدريس وربطهم بالمواد والفصول" },
    { icon: ChartLineUp, title: "الدرجات والحضور", desc: "تتبع الأداء والحضور بشكل يومي" },
    { icon: Robot, title: "ذكاء اصطناعي", desc: "تقارير تربوية ذكية ومساعد للمعلمين" },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2" data-testid="brand-logo">
            <div className="w-9 h-9 bg-[#0A2540] rounded-md flex items-center justify-center">
              <GraduationCap size={20} weight="fill" color="#fff" />
            </div>
            <span className="font-heading font-black text-xl">المدرسة</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/login"><Button variant="ghost" data-testid="nav-login-btn">تسجيل الدخول</Button></Link>
            <Link to="/register">
              <Button className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="nav-register-btn">إنشاء حساب</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 swiss-grid opacity-60" />
        <div className="relative max-w-7xl mx-auto px-6 py-20 md:py-32 grid md:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            className="md:col-span-7"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-full text-xs font-bold tracking-widest uppercase text-slate-700 mb-6" data-testid="hero-badge">
              <span className="w-1.5 h-1.5 bg-[#E63946] rounded-full" />
              نظام إدارة مدرسي شامل
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] mb-6" data-testid="hero-title">
              إدارة مدرستك<br />
              <span className="relative inline-block">
                <span className="relative z-10">بذكاء وبساطة.</span>
                <span className="absolute -bottom-1 right-0 left-0 h-3 bg-[#E63946]/20 -z-0" />
              </span>
            </h1>
            <p className="text-lg text-slate-600 max-w-xl mb-8 leading-relaxed">
              منصة موحدة لإدارة الطلاب والمعلمين والفصول والدرجات والجدول الدراسي،
              مدعومة بذكاء اصطناعي يولد تقارير تربوية احترافية.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => nav("/register")} className="bg-[#0A2540] hover:bg-[#0F3A66] text-white px-8 py-6 text-base" data-testid="hero-cta-register">
                ابدأ الآن مجاناً
              </Button>
              <Button onClick={() => nav("/login")} variant="outline" className="px-8 py-6 text-base border-slate-300" data-testid="hero-cta-login">
                دخول المستخدمين
              </Button>
            </div>
            <div className="mt-10 flex items-center gap-6 text-xs text-slate-500">
              <div className="flex items-center gap-2"><Users size={16} weight="duotone" /> 4 أدوار مختلفة</div>
              <div className="flex items-center gap-2"><Robot size={16} weight="duotone" /> Claude Sonnet 4.5</div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.15 }}
            className="md:col-span-5"
          >
            <div className="relative">
              <div className="absolute -inset-3 bg-[#0A2540] rounded-2xl rotate-2" />
              <div className="relative bg-white border-2 border-[#0A2540] rounded-2xl p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-500">إحصائيات اليوم</span>
                  <span className="text-xs text-[#2A9D8F] font-bold">● مباشر</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { l: "الطلاب", v: "1,248", c: "#0A2540" },
                    { l: "المعلمون", v: "84", c: "#E63946" },
                    { l: "نسبة الحضور", v: "96%", c: "#2A9D8F" },
                    { l: "متوسط الدرجات", v: "87.4", c: "#F4A261" },
                  ].map((s) => (
                    <div key={s.l} className="border border-slate-200 rounded-md p-4">
                      <div className="text-xs text-slate-500 mb-2 font-medium">{s.l}</div>
                      <div className="font-heading text-3xl font-black" style={{ color: s.c }}>{s.v}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-200">
                  <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">آخر النشاطات</div>
                  <ul className="text-sm space-y-1.5">
                    <li className="flex justify-between"><span>تسجيل حضور 7-أ</span><span className="text-slate-400">منذ 5د</span></li>
                    <li className="flex justify-between"><span>تقرير ذكي للأحمد</span><span className="text-slate-400">منذ 12د</span></li>
                    <li className="flex justify-between"><span>اختبار رياضيات</span><span className="text-slate-400">منذ 1س</span></li>
                  </ul>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-slate-200 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="mb-12">
            <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-3">الميزات</div>
            <h2 className="font-heading text-3xl md:text-4xl font-bold tracking-tight max-w-2xl">كل ما تحتاجه إدارة المدرسة في مكان واحد.</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => {
              const I = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md hover:-translate-y-1 transition-all"
                  data-testid={`feature-${i}`}
                >
                  <div className="w-12 h-12 bg-[#0A2540]/5 rounded-md flex items-center justify-center mb-4">
                    <I size={24} weight="duotone" color="#0A2540" />
                  </div>
                  <h3 className="font-heading font-bold text-lg mb-2">{f.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-6 text-sm text-slate-500 flex justify-between">
          <span>© {new Date().getFullYear()} نظام إدارة المدرسة</span>
          <span>صنع بعناية</span>
        </div>
      </footer>
    </div>
  );
}
