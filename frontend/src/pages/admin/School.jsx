import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Buildings } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminSchool() {
  const [form, setForm] = useState({ name: "", address: "", phone: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/school").then(({ data }) => setForm({ name: data.name || "", address: data.address || "", phone: data.phone || "" }));
  }, []);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api.put("/school", form); toast.success("تم تحديث بيانات المدرسة");
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl" data-testid="admin-school-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إعدادات</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">بيانات المدرسة</h1>
      </div>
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
