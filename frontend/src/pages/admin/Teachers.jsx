import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, PencilSimple, Trash, Copy, CheckCircle, Lock, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import WhatsAppCredsButton from "../../components/WhatsAppCredsButton";

export default function AdminTeachers() {
  const [items, setItems] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [open, setOpen] = useState(false);
  const [credsOpen, setCredsOpen] = useState(false);
  const [creds, setCreds] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", subject_ids: [] });

  const resendCreds = async (t) => {
    if (!window.confirm(`سيتم توليد كلمة مرور جديدة وإرسالها لـ ${t.name} عبر واتساب. متابعة؟`)) return;
    try {
      const { data } = await api.post(`/staff/${t.id}/reset-password`);
      setCreds({ email: data.email, password: data.password, phone: data.phone, name: data.name, role: data.role });
      setCredsOpen(true);
    } catch (err) { toast.error("فشل توليد كلمة المرور"); }
  };

  const load = async () => {
    const [t, s] = await Promise.all([api.get("/teachers"), api.get("/subjects")]);
    setItems(t.data); setSubjects(s.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ name: "", email: "", password: "", phone: "", subject_ids: [] }); setOpen(true); };
  const openEdit = (it) => { setEditing(it); setForm({ name: it.name, email: it.email || "", password: "", phone: it.phone || "", subject_ids: it.subject_ids || [] }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        const payload = { name: form.name, email: form.email, phone: form.phone, subject_ids: form.subject_ids };
        if (form.password) payload.password = form.password;
        await api.put(`/staff/${editing.id}`, payload);
        toast.success("تم التحديث");
      } else {
        const payload = { name: form.name, email: form.email, phone: form.phone, subject_ids: form.subject_ids };
        if (form.password) payload.password = form.password;
        const { data } = await api.post("/teachers", payload);
        toast.success("تمت الإضافة");
        if (data.generated_password) {
          setCreds({ email: data.email, password: data.generated_password, phone: data.phone, name: data.name, role: "teacher" });
          setCredsOpen(true);
        }
      }
      setOpen(false); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("هل تريد الحذف؟")) return;
    await api.delete(`/teachers/${id}`); toast.success("تم الحذف"); load();
  };

  const toggleSubject = (sid) => {
    setForm((f) => f.subject_ids.includes(sid)
      ? { ...f, subject_ids: f.subject_ids.filter((x) => x !== sid) }
      : { ...f, subject_ids: [...f.subject_ids, sid] });
  };

  const subjectName = (id) => subjects.find((s) => s.id === id)?.name || "";

  return (
    <div className="space-y-6" data-testid="admin-teachers-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">المعلمون</h1>
          <p className="text-sm text-slate-500 mt-1">يتم إنشاء حساب لكل معلم وتسليم بيانات الدخول له.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-teacher-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة معلم
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md" dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">{editing ? "تعديل معلم" : "إضافة معلم"}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الاسم</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="teacher-name" /></div>
              <div><Label>البريد *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="teacher-email" /></div>
              <div><Label>كلمة المرور (تترك فارغة للتوليد)</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="teacher-password" /></div>
              <div><Label>الجوال</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div>
                <Label className="mb-2 block">المواد</Label>
                <div className="flex flex-wrap gap-2">
                  {subjects.length === 0 && <span className="text-xs text-slate-400">أضف مواد أولاً</span>}
                  {subjects.map((s) => {
                    const on = form.subject_ids.includes(s.id);
                    return (
                      <button type="button" key={s.id} onClick={() => toggleSubject(s.id)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${on ? "bg-[#0A2540] text-white border-[#0A2540]" : "bg-white border-slate-300"}`}>
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-teacher">حفظ</Button></DialogFooter>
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
              <th className="p-3 text-start font-bold">المواد</th>
              <th className="p-3 text-start font-bold">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا يوجد معلمون بعد</td></tr>}
            {items.map((t) => (
              <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium">{t.name}</td>
                <td className="p-3 text-slate-600">{t.email || "—"}</td>
                <td className="p-3">{t.phone || "—"}</td>
                <td className="p-3 text-slate-600">{(t.subject_ids || []).map(subjectName).filter(Boolean).join("، ") || "—"}</td>
                <td className="p-3">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => resendCreds(t)} data-testid={`resend-creds-${t.id}`} title="إعادة إرسال البيانات عبر واتساب"><PaperPlaneTilt size={16} color="#25D366" weight="fill" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(t)} data-testid={`edit-teacher-${t.id}`}><PencilSimple size={16} /></Button>
                    <Button size="icon" variant="ghost" onClick={() => del(t.id)} data-testid={`delete-teacher-${t.id}`}><Trash size={16} color="#E63946" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={credsOpen} onOpenChange={setCredsOpen}>
        <DialogContent dir="rtl" data-testid="teacher-creds-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <CheckCircle size={20} weight="fill" color="#2A9D8F" /> تم إنشاء حساب المعلم
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-slate-600">سلم بيانات الدخول التالية للمعلم:</p>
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
                password={creds?.password} role={creds?.role || "teacher"}
                className="w-full"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
