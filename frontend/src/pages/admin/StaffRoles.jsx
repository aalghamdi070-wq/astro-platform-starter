import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash, ShieldCheck, Copy, CheckCircle, Lock, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import WhatsAppCredsButton from "../../components/WhatsAppCredsButton";

const ROLE_OPTIONS = [
  { v: "vice_principal", l: "وكيل المدرسة" },
  { v: "counselor", l: "موجه طلابي" },
  { v: "activity_leader", l: "رائد النشاط" },
];

const ROLE_LABEL = {
  vice_principal: "وكيل المدرسة", counselor: "موجه طلابي",
  activity_leader: "رائد النشاط", teacher: "معلم",
};

export default function AdminStaffRoles() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [credsOpen, setCredsOpen] = useState(false);
  const [creds, setCreds] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "vice_principal", password: "" });

  const load = async () => {
    const [v, c, a] = await Promise.all([
      api.get("/staff?role=vice_principal"),
      api.get("/staff?role=counselor"),
      api.get("/staff?role=activity_leader"),
    ]);
    setItems([...v.data, ...c.data, ...a.data]);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      const { data } = await api.post("/staff", payload);
      toast.success("تم الإنشاء");
      if (data.generated_password) {
        setCreds({ email: data.email, password: data.generated_password, phone: data.phone, name: data.name, role: data.role });
        setCredsOpen(true);
      }
      setOpen(false); setForm({ name: "", email: "", phone: "", role: "vice_principal", password: "" });
      load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("حذف الحساب؟")) return;
    await api.delete(`/staff/${id}`); toast.success("تم الحذف"); load();
  };

  const resendCreds = async (s) => {
    if (!window.confirm(`سيتم توليد كلمة مرور جديدة وإرسالها لـ ${s.name} عبر واتساب. متابعة؟`)) return;
    try {
      const { data } = await api.post(`/staff/${s.id}/reset-password`);
      setCreds({ email: data.email, password: data.password, phone: data.phone, name: data.name, role: data.role });
      setCredsOpen(true);
    } catch (err) { toast.error("فشل توليد كلمة المرور"); }
  };

  return (
    <div className="space-y-6" data-testid="admin-staff-roles-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">صلاحيات</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الإدارة المساندة</h1>
          <p className="text-sm text-slate-500 mt-1">إنشاء حسابات الوكيل والموجه ورائد النشاط مع صلاحياتهم.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-staff-role-btn">
              <Plus size={16} className="ms-1" /> إضافة حساب
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><ShieldCheck size={18} /> إضافة صاحب صلاحية</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الدور</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger data-testid="staff-role"><SelectValue /></SelectTrigger>
                  <SelectContent>{ROLE_OPTIONS.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>الاسم</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="staff-name" /></div>
              <div><Label>البريد</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="staff-email" /></div>
              <div><Label>الجوال</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>كلمة المرور (تترك فارغة للتوليد)</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="staff-password" /></div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-staff">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">الاسم</th>
              <th className="p-3 text-start font-bold">الدور</th>
              <th className="p-3 text-start font-bold">البريد</th>
              <th className="p-3 text-start font-bold">الجوال</th>
              <th className="p-3 text-start font-bold"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا توجد حسابات بعد</td></tr>}
            {items.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3"><span className="px-2 py-0.5 text-xs bg-[#0A2540]/5 border border-[#0A2540]/20 rounded-full">{ROLE_LABEL[s.role]}</span></td>
                <td className="p-3 text-slate-600">{s.email}</td>
                <td className="p-3">{s.phone || "—"}</td>
                <td className="p-3">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => resendCreds(s)} title="إعادة إرسال البيانات عبر واتساب"><PaperPlaneTilt size={16} color="#25D366" weight="fill" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => del(s.id)}><Trash size={16} color="#E63946" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={credsOpen} onOpenChange={setCredsOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><CheckCircle size={20} weight="fill" color="#2A9D8F" /> تم إنشاء الحساب</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-slate-600">سلم بيانات الدخول:</p>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-4 font-mono text-sm space-y-2">
              <div className="flex justify-between items-center"><span>البريد: <strong>{creds?.email}</strong></span><Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(creds?.email || ""); toast.success("تم النسخ"); }}><Copy size={14} /></Button></div>
              <div className="flex justify-between items-center"><span><Lock size={12} className="inline ms-1" /> كلمة المرور: <strong>{creds?.password}</strong></span><Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(creds?.password || ""); toast.success("تم النسخ"); }}><Copy size={14} /></Button></div>
            </div>
            {creds?.phone && (
              <WhatsAppCredsButton
                phone={creds?.phone} name={creds?.name} email={creds?.email}
                password={creds?.password} role={creds?.role || "vice_principal"}
                className="w-full"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
