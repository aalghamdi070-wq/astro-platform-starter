import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { GraduationCap, Buildings } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { formatApiError } from "../lib/api";

export default function Register() {
  const { } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "", email: "", password: "", phone: "",
    school: { name: "", address: "", phone: "" },
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/auth/register-admin", form);
      if (data.token) localStorage.setItem("school_token", data.token);
      toast.success(`تم إنشاء مدرستك "${data.school_name}" بنجاح`);
      window.location.href = "/admin";
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "فشل إنشاء الحساب");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6" data-testid="register-page">
      <form onSubmit={submit} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-8 shadow-sm" data-testid="register-form">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <div className="w-9 h-9 bg-[#0A2540] rounded-md flex items-center justify-center">
            <GraduationCap size={20} weight="fill" color="#fff" />
          </div>
          <span className="font-heading font-black text-xl">المدرسة</span>
        </Link>

        <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-2">للمدراء فقط</div>
        <h2 className="font-heading text-3xl font-black tracking-tight mb-1">سجّل مدرستك</h2>
        <p className="text-sm text-slate-500 mb-6">
          أنشئ حساب مدرستك وابدأ بإضافة المعلمين وأولياء الأمور والطلاب.
        </p>

        <div className="flex gap-2 mb-6">
          <div className={`flex-1 h-1 rounded-full ${step >= 1 ? "bg-[#0A2540]" : "bg-slate-200"}`} />
          <div className={`flex-1 h-1 rounded-full ${step >= 2 ? "bg-[#0A2540]" : "bg-slate-200"}`} />
        </div>

        {step === 1 && (
          <div className="space-y-4" data-testid="step-school">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-1">
              <Buildings size={18} weight="duotone" /> بيانات المدرسة
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">اسم المدرسة *</Label>
              <Input required value={form.school.name}
                onChange={(e) => setForm({ ...form, school: { ...form.school, name: e.target.value } })}
                className="mt-1.5" data-testid="school-name" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">العنوان</Label>
              <Input value={form.school.address}
                onChange={(e) => setForm({ ...form, school: { ...form.school, address: e.target.value } })}
                className="mt-1.5" data-testid="school-address" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">هاتف المدرسة</Label>
              <Input value={form.school.phone}
                onChange={(e) => setForm({ ...form, school: { ...form.school, phone: e.target.value } })}
                className="mt-1.5" data-testid="school-phone" />
            </div>
            <Button type="button" onClick={() => form.school.name ? setStep(2) : toast.error("اسم المدرسة مطلوب")}
              className="w-full bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="step-next">
              التالي →
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4" data-testid="step-admin">
            <div className="text-sm font-bold text-slate-700">بيانات حساب المدير</div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">الاسم الكامل *</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5" data-testid="admin-name" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">البريد الإلكتروني *</Label>
              <Input type="email" required value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1.5" data-testid="admin-email" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">كلمة المرور *</Label>
              <Input type="password" required minLength={6} value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1.5" data-testid="admin-password" />
            </div>
            <div>
              <Label className="text-xs font-bold tracking-widest text-slate-600">الجوال</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1.5" data-testid="admin-phone" />
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep(1)} className="flex-1" data-testid="step-back">السابق</Button>
              <Button type="submit" disabled={busy} className="flex-[2] bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="register-submit">
                {busy ? "جارٍ الإنشاء..." : "إنشاء المدرسة"}
              </Button>
            </div>
          </div>
        )}

        <p className="mt-6 text-sm text-slate-500 text-center">
          لديك حساب بالفعل؟{" "}
          <Link to="/login" className="text-[#0A2540] font-bold hover:underline" data-testid="link-login">تسجيل الدخول</Link>
        </p>
        <p className="mt-3 text-xs text-slate-400 text-center">
          المعلمون وأولياء الأمور لا يسجلون من هنا — يقوم المدير بإنشاء حساباتهم.
        </p>
      </form>
    </div>
  );
}
