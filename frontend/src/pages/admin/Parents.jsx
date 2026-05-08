import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash, Copy, CheckCircle, Lock, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import WhatsAppCredsButton from "../../components/WhatsAppCredsButton";

export default function AdminParents() {
  const [items, setItems] = useState([]);
  const [students, setStudents] = useState([]);
  const [open, setOpen] = useState(false);
  const [credsOpen, setCredsOpen] = useState(false);
  const [creds, setCreds] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });

  const load = async () => {
    const [p, s] = await Promise.all([api.get("/parents"), api.get("/students")]);
    setItems(p.data); setStudents(s.data);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.password) payload.password = Math.random().toString(36).slice(2, 10);
      const { data } = await api.post("/parents", payload);
      toast.success("تمت إضافة ولي الأمر");
      setCreds({ email: data.email, password: payload.password, phone: data.phone, name: data.name, role: "parent" });
      setForm({ name: "", email: "", password: "", phone: "" });
      setOpen(false); setCredsOpen(true); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("حذف ولي الأمر؟ سيتم فصل الطلاب المرتبطين به.")) return;
    await api.delete(`/parents/${id}`); toast.success("تم الحذف"); load();
  };

  const resendCreds = async (p) => {
    if (!window.confirm(`سيتم توليد كلمة مرور جديدة وإرسالها لـ ${p.name} عبر واتساب. متابعة؟`)) return;
    try {
      const { data } = await api.post(`/parents/${p.id}/reset-password`);
      setCreds({ email: data.email, password: data.password, phone: data.phone, name: data.name, role: "parent" });
      setCredsOpen(true);
    } catch (err) { toast.error("فشل توليد كلمة المرور"); }
  };

  const childrenOf = (pid) => students.filter((s) => s.parent_id === pid);

  return (
    <div className="space-y-6" data-testid="admin-parents-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">أولياء الأمور</h1>
          <p className="text-sm text-slate-500 mt-1">إضافة أولياء الأمور وعرض أبنائهم. يمكن لولي الأمر رؤية جميع أبنائه في حساب واحد.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-parent-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة ولي أمر
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">إضافة ولي أمر</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الاسم</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="parent-form-name" /></div>
              <div><Label>البريد الإلكتروني</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="parent-form-email" /></div>
              <div><Label>كلمة المرور (اتركها فارغة للتوليد)</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="parent-form-password" /></div>
              <div><Label>الجوال</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-parent">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">الاسم</th>
              <th className="p-3 text-start font-bold">البريد</th>
              <th className="p-3 text-start font-bold">الجوال</th>
              <th className="p-3 text-start font-bold">الأبناء</th>
              <th className="p-3 text-start font-bold"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا يوجد أولياء أمور بعد</td></tr>}
            {items.map((p) => {
              const kids = childrenOf(p.id);
              return (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-3 font-medium">{p.name}</td>
                  <td className="p-3 text-slate-600">{p.email}</td>
                  <td className="p-3">{p.phone || "—"}</td>
                  <td className="p-3">
                    {kids.length === 0 ? <span className="text-slate-400">—</span> :
                      <div className="flex flex-wrap gap-1">
                        {kids.map((k) => <span key={k.id} className="text-xs bg-[#0A2540]/5 border border-[#0A2540]/20 rounded-full px-2 py-0.5">{k.name}</span>)}
                      </div>}
                  </td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => resendCreds(p)} title="إعادة إرسال البيانات عبر واتساب"><PaperPlaneTilt size={16} color="#25D366" weight="fill" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => del(p.id)} data-testid={`delete-parent-${p.id}`}><Trash size={16} color="#E63946" /></Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog open={credsOpen} onOpenChange={setCredsOpen}>
        <DialogContent dir="rtl" data-testid="parent-creds-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <CheckCircle size={20} weight="fill" color="#2A9D8F" /> بيانات حساب ولي الأمر
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-slate-600">سلم بيانات الدخول التالية لولي الأمر:</p>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-4 font-mono text-sm space-y-2">
              <div className="flex justify-between items-center">
                <span>البريد: <strong>{creds?.email}</strong></span>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(creds?.email || ""); toast.success("تم النسخ"); }}><Copy size={14} /></Button>
              </div>
              <div className="flex justify-between items-center">
                <span><Lock size={12} className="inline ms-1" /> كلمة المرور: <strong>{creds?.password}</strong></span>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(creds?.password || ""); toast.success("تم النسخ"); }}><Copy size={14} /></Button>
              </div>
            </div>
            <Button className="w-full" onClick={() => {
              navigator.clipboard.writeText(`البريد: ${creds?.email}\nكلمة المرور: ${creds?.password}`);
              toast.success("تم نسخ البيانات");
            }}>نسخ كل البيانات</Button>
            {creds?.phone && (
              <WhatsAppCredsButton
                phone={creds?.phone} name={creds?.name} email={creds?.email}
                password={creds?.password} role="parent"
                className="w-full"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
