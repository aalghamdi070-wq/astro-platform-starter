import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { GraduationCap } from "@phosphor-icons/react";
import { toast } from "sonner";
import { formatApiError } from "../lib/api";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await login(email, password);
      toast.success(`أهلاً ${u.name}`);
      nav(`/${u.role}`);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "فشل تسجيل الدخول");
    } finally {
      setBusy(false);
    }
  };

  const fill = (em, pw) => { setEmail(em); setPassword(pw); };

  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-slate-50">
      {/* Left brand */}
      <div className="hidden md:flex relative bg-[#0A2540] text-white p-10 flex-col justify-between overflow-hidden">
        <div className="absolute inset-0 grain opacity-50" />
        <div className="relative">
          <Link to="/" className="flex items-center gap-2" data-testid="login-brand">
            <div className="w-10 h-10 bg-white rounded-md flex items-center justify-center">
              <GraduationCap size={22} weight="fill" color="#0A2540" />
            </div>
            <span className="font-heading font-black text-xl">المدرسة</span>
          </Link>
        </div>
        <div className="relative">
          <h1 className="font-heading text-4xl lg:text-5xl font-black tracking-tight leading-tight mb-6">
            مرحباً بعودتك.<br />
            <span className="text-[#E63946]">دعنا نبدأ يومك.</span>
          </h1>
          <p className="text-slate-300 text-sm max-w-md leading-relaxed">
            منصة موحدة تجمع المدير والمعلمين والطلاب وأولياء الأمور في تجربة سلسة وذكية.
          </p>
        </div>
        <div className="relative text-xs text-slate-400">© نظام إدارة المدرسة</div>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center p-6 md:p-10">
        <form onSubmit={submit} className="w-full max-w-md" data-testid="login-form">
          <h2 className="font-heading text-3xl font-black tracking-tight mb-2">تسجيل الدخول</h2>
          <p className="text-sm text-slate-500 mb-8">ادخل بيانات حسابك للمتابعة</p>

          <div className="space-y-4">
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">البريد الإلكتروني</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
                placeholder="example@school.com" className="mt-1.5" data-testid="login-email" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">كلمة المرور</Label>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required
                placeholder="••••••••" className="mt-1.5" data-testid="login-password" />
            </div>
          </div>

          <Button type="submit" disabled={busy} className="w-full mt-6 bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="login-submit">
            {busy ? "جارٍ الدخول..." : "تسجيل الدخول"}
          </Button>

          <div className="mt-6 p-4 bg-slate-100 rounded-md border border-slate-200">
            <div className="text-xs font-bold tracking-widest uppercase text-slate-500 mb-2">حسابات تجريبية</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button type="button" onClick={() => fill("admin@school.com", "Admin@123")} className="text-start hover:text-[#0A2540]" data-testid="quick-admin">
                <div className="font-bold">المدير</div>
                <div className="text-slate-500">admin@school.com</div>
              </button>
              <button type="button" onClick={() => fill("teacher@school.com", "Teacher@123")} className="text-start hover:text-[#0A2540]" data-testid="quick-teacher">
                <div className="font-bold">المعلم</div>
                <div className="text-slate-500">teacher@school.com</div>
              </button>
              <button type="button" onClick={() => fill("student@school.com", "Student@123")} className="text-start hover:text-[#0A2540]" data-testid="quick-student">
                <div className="font-bold">الطالب</div>
                <div className="text-slate-500">student@school.com</div>
              </button>
              <button type="button" onClick={() => fill("parent@school.com", "Parent@123")} className="text-start hover:text-[#0A2540]" data-testid="quick-parent">
                <div className="font-bold">ولي الأمر</div>
                <div className="text-slate-500">parent@school.com</div>
              </button>
            </div>
          </div>

          <p className="mt-6 text-sm text-slate-500 text-center">
            ليس لديك حساب؟{" "}
            <Link to="/register" className="text-[#0A2540] font-bold hover:underline" data-testid="link-register">إنشاء حساب جديد</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
