import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { GraduationCap, Ticket } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { formatApiError } from "../lib/api";

export default function ParentRegister() {
  const nav = useNavigate();
  const [form, setForm] = useState({ invite_code: "", name: "", email: "", password: "", phone: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data } = await api.post("/auth/register-parent", { ...form, invite_code: form.invite_code.toUpperCase() });
      if (data.token) localStorage.setItem("school_token", data.token);
      toast.success(`أهلاً بك في ${data.school_name}`);
      window.location.href = "/parent";
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "فشل التسجيل");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6" data-testid="parent-register-page">
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8 shadow-sm" data-testid="parent-register-form">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <div className="w-9 h-9 bg-[#0A2540] rounded-md flex items-center justify-center">
            <GraduationCap size={20} weight="fill" color="#fff" />
          </div>
          <span className="font-heading font-black text-xl">المدرسة</span>
        </Link>

        <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-2">ولي أمر</div>
        <h2 className="font-heading text-3xl font-black tracking-tight mb-1">انضم إلى مدرستك</h2>
        <p className="text-sm text-slate-500 mb-6">احصل على رمز المدرسة من إدارة مدرستك ثم سجّل حسابك.</p>

        <div className="space-y-4">
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600 flex items-center gap-1">
              <Ticket size={14} weight="duotone" /> رمز المدرسة *
            </Label>
            <Input
              required
              value={form.invite_code}
              onChange={(e) => setForm({ ...form, invite_code: e.target.value.toUpperCase() })}
              placeholder="مثال: A7K9XB42"
              className="mt-1.5 font-mono text-center tracking-[0.4em] text-lg uppercase"
              data-testid="parent-invite-code"
              maxLength={8}
            />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">الاسم الكامل *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" data-testid="parent-reg-name" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">البريد الإلكتروني *</Label>
            <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5" data-testid="parent-reg-email" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">كلمة المرور *</Label>
            <Input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1.5" data-testid="parent-reg-password" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">الجوال</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" data-testid="parent-reg-phone" />
          </div>
        </div>

        <Button type="submit" disabled={busy} className="w-full mt-6 bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="parent-register-submit">
          {busy ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
        </Button>

        <p className="mt-6 text-sm text-slate-500 text-center">
          لديك حساب؟ <Link to="/login" className="text-[#0A2540] font-bold hover:underline">تسجيل الدخول</Link>
        </p>
        <p className="mt-3 text-xs text-slate-400 text-center">
          سيتم ربط أبنائك بحسابك من قبل المدير عند إضافتهم.
        </p>
      </form>
    </div>
  );
}
