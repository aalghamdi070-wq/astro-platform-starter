import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { GraduationCap } from "@phosphor-icons/react";
import { toast } from "sonner";
import { formatApiError } from "../lib/api";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "student", phone: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await register(form);
      toast.success(`تم إنشاء الحساب! أهلاً ${u.name}`);
      nav(`/${u.role}`);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "فشل إنشاء الحساب");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8 shadow-sm" data-testid="register-form">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <div className="w-9 h-9 bg-[#0A2540] rounded-md flex items-center justify-center">
            <GraduationCap size={20} weight="fill" color="#fff" />
          </div>
          <span className="font-heading font-black text-xl">المدرسة</span>
        </Link>
        <h2 className="font-heading text-3xl font-black tracking-tight mb-1">إنشاء حساب جديد</h2>
        <p className="text-sm text-slate-500 mb-6">انضم إلى منصتنا التعليمية</p>

        <div className="space-y-4">
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">الاسم الكامل</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1.5" data-testid="register-name" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">البريد الإلكتروني</Label>
            <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1.5" data-testid="register-email" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">كلمة المرور</Label>
            <Input type="password" required minLength={6} value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-1.5" data-testid="register-password" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">رقم الجوال (اختياري)</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1.5" data-testid="register-phone" />
          </div>
          <div>
            <Label className="text-xs font-bold tracking-widest text-slate-600">نوع الحساب</Label>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
              <SelectTrigger className="mt-1.5" data-testid="register-role"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="student">طالب</SelectItem>
                <SelectItem value="parent">ولي أمر</SelectItem>
                <SelectItem value="teacher">معلم</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button type="submit" disabled={busy} className="w-full mt-6 bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="register-submit">
          {busy ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
        </Button>

        <p className="mt-6 text-sm text-slate-500 text-center">
          لديك حساب بالفعل؟{" "}
          <Link to="/login" className="text-[#0A2540] font-bold hover:underline" data-testid="link-login">تسجيل الدخول</Link>
        </p>
      </form>
    </div>
  );
}
