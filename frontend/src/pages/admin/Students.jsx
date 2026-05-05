import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, PencilSimple, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminStudents() {
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", class_id: "", date_of_birth: "", gender: "ذكر" });

  const load = async () => {
    const [s, c] = await Promise.all([api.get("/students"), api.get("/classes")]);
    setItems(s.data); setClasses(c.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ name: "", email: "", password: "", class_id: "", date_of_birth: "", gender: "ذكر" }); setOpen(true); };
  const openEdit = (it) => { setEditing(it); setForm({ name: it.name, email: it.email || "", password: "", class_id: it.class_id || "", date_of_birth: it.date_of_birth || "", gender: it.gender || "ذكر" }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.class_id) delete payload.class_id;
      if (!payload.email) delete payload.email;
      if (!payload.password) delete payload.password;
      if (editing) await api.put(`/students/${editing.id}`, payload);
      else await api.post("/students", payload);
      toast.success(editing ? "تم التحديث" : "تمت الإضافة");
      setOpen(false); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("هل تريد الحذف؟")) return;
    await api.delete(`/students/${id}`); toast.success("تم الحذف"); load();
  };

  const className = (cid) => classes.find((c) => c.id === cid)?.name || "—";

  return (
    <div className="space-y-6" data-testid="admin-students-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الطلاب</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-student-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة طالب
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md" dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">{editing ? "تعديل طالب" : "إضافة طالب"}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الاسم</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="student-name" /></div>
              <div><Label>البريد (لإنشاء حساب)</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="student-email" /></div>
              {!editing && <div><Label>كلمة المرور</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="student-password" /></div>}
              <div><Label>الفصل</Label>
                <Select value={form.class_id || "none"} onValueChange={(v) => setForm({ ...form, class_id: v === "none" ? "" : v })}>
                  <SelectTrigger data-testid="student-class"><SelectValue placeholder="اختر الفصل" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>تاريخ الميلاد</Label><Input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} /></div>
                <div><Label>الجنس</Label>
                  <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="ذكر">ذكر</SelectItem><SelectItem value="أنثى">أنثى</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-student">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-start">
              <th className="p-3 text-start font-bold">الاسم</th>
              <th className="p-3 text-start font-bold">البريد</th>
              <th className="p-3 text-start font-bold">الفصل</th>
              <th className="p-3 text-start font-bold">الجنس</th>
              <th className="p-3 text-start font-bold">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا يوجد طلاب بعد</td></tr>}
            {items.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3 text-slate-600">{s.email || "—"}</td>
                <td className="p-3">{className(s.class_id)}</td>
                <td className="p-3">{s.gender || "—"}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(s)} data-testid={`edit-student-${s.id}`}><PencilSimple size={16} /></Button>
                    <Button size="icon" variant="ghost" onClick={() => del(s.id)} data-testid={`delete-student-${s.id}`}><Trash size={16} color="#E63946" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
