import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Buildings, Ticket, Copy, ArrowsClockwise } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminSchool() {
  const [form, setForm] = useState({ name: "", address: "", phone: "" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyCode, setBusyCode] = useState(false);

  useEffect(() => {
    api.get("/school").then(({ data }) => {
      setForm({ name: data.name || "", address: data.address || "", phone: data.phone || "" });
      setCode(data.invite_code || "");
    });
  }, []);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api.put("/school", form); toast.success("تم تحديث بيانات المدرسة");
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusy(false); }
  };

  const regenerate = async () => {
    if (!window.confirm("تجديد الرمز سيُبطل الرمز الحالي. هل تريد المتابعة؟")) return;
    setBusyCode(true);
    try {
      const { data } = await api.post("/school/regenerate-code");
      setCode(data.invite_code); toast.success("تم تجديد الرمز");
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusyCode(false); }
  };

  const copy = (txt) => { navigator.clipboard.writeText(txt); toast.success("تم النسخ"); };

  const registerLink = `${window.location.origin}/parent-register`;

  return (
    <div className="space-y-6 max-w-3xl" data-testid="admin-school-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إعدادات</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">بيانات المدرسة</h1>
      </div>

      {/* Invite Code Card */}
      <div className="bg-[#0A2540] text-white rounded-lg p-6 relative overflow-hidden" data-testid="invite-code-card">
        <div className="absolute inset-0 grain opacity-30" />
        <div className="relative">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold text-slate-300 mb-2">
            <Ticket size={14} weight="fill" /> رمز المدرسة
          </div>
          <h3 className="font-heading text-xl font-bold mb-3">رمز التسجيل لأولياء الأمور</h3>
          <p className="text-sm text-slate-300 mb-4 leading-relaxed">
            شارك هذا الرمز مع أولياء الأمور ليتمكنوا من إنشاء حساباتهم بأنفسهم. ستقوم بربط أبنائهم بحساباتهم من صفحة الطلاب.
          </p>
          <div className="bg-white/10 border border-white/20 backdrop-blur-sm rounded-md p-4 mb-3">
            <div className="font-mono text-3xl md:text-4xl font-black tracking-[0.4em] text-center" data-testid="invite-code-value">
              {code || "..."}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => copy(code)} variant="outline" className="bg-white text-[#0A2540] border-white hover:bg-slate-100" data-testid="copy-code-btn">
              <Copy size={16} className="ms-1" /> نسخ الرمز
            </Button>
            <Button onClick={() => copy(registerLink)} variant="outline" className="bg-transparent text-white border-white/40 hover:bg-white/10" data-testid="copy-link-btn">
              نسخ رابط التسجيل
            </Button>
            <Button onClick={regenerate} disabled={busyCode} variant="outline" className="bg-transparent text-white border-white/40 hover:bg-white/10" data-testid="regenerate-code-btn">
              <ArrowsClockwise size={16} className="ms-1" /> تجديد
            </Button>
          </div>
        </div>
      </div>

      {/* School details form */}
      <form onSubmit={save} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
          <Buildings size={18} weight="duotone" /> معلومات أساسية
        </div>
        <div>
          <Label className="text-xs font-bold tracking-widest text-slate-600">اسم المدرسة</Label>
          <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" data-testid="school-name-input" />
        </div>
        <div>
          <Label className="text-xs font-bold tracking-widest text-slate-600">العنوان</Label>
          <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1.5" data-testid="school-address-input" />
        </div>
        <div>
          <Label className="text-xs font-bold tracking-widest text-slate-600">الهاتف</Label>
          <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" data-testid="school-phone-input" />
        </div>
        <Button type="submit" disabled={busy} className="bg-[#0A2540] hover:bg-[#0F3A66] py-6 px-8" data-testid="save-school">
          {busy ? "جارٍ الحفظ..." : "حفظ التغييرات"}
        </Button>
      </form>
    </div>
  );
}
