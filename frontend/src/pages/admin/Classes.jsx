import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, PencilSimple, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminClasses() {
  const [items, setItems] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", grade_level: "", homeroom_teacher_id: "" });

  const load = async () => {
    const [c, t] = await Promise.all([api.get("/classes"), api.get("/teachers")]);
    setItems(c.data); setTeachers(t.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ name: "", grade_level: "", homeroom_teacher_id: "" }); setOpen(true); };
  const openEdit = (it) => { setEditing(it); setForm({ name: it.name, grade_level: it.grade_level, homeroom_teacher_id: it.homeroom_teacher_id || "" }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.homeroom_teacher_id) delete payload.homeroom_teacher_id;
      if (editing) await api.put(`/classes/${editing.id}`, payload);
      else await api.post("/classes", payload);
      toast.success(editing ? "تم التحديث" : "تمت الإضافة");
      setOpen(false); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("حذف الفصل؟")) return;
    await api.delete(`/classes/${id}`); toast.success("تم الحذف"); load();
  };

  const teacherName = (id) => teachers.find((t) => t.id === id)?.name || "—";

  return (
    <div className="space-y-6" data-testid="admin-classes-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الفصول</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-class-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة فصل
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md" dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">{editing ? "تعديل فصل" : "إضافة فصل"}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>اسم الفصل (مثل: 7-أ)</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="class-name" /></div>
              <div><Label>المرحلة الدراسية</Label><Input required value={form.grade_level} placeholder="مثل: المتوسط الأول" onChange={(e) => setForm({ ...form, grade_level: e.target.value })} data-testid="class-grade" /></div>
              <div><Label>معلم الفصل</Label>
                <Select value={form.homeroom_teacher_id || "none"} onValueChange={(v) => setForm({ ...form, homeroom_teacher_id: v === "none" ? "" : v })}>
                  <SelectTrigger data-testid="class-teacher"><SelectValue placeholder="اختر معلم" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون</SelectItem>
                    {teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-class">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 && <div className="col-span-full p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-lg">لا توجد فصول بعد</div>}
        {items.map((c) => (
          <div key={c.id} className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-md transition-all" data-testid={`class-card-${c.id}`}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="font-heading text-2xl font-black tracking-tight">{c.name}</div>
                <div className="text-xs text-slate-500 mt-1">{c.grade_level}</div>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => openEdit(c)}><PencilSimple size={16} /></Button>
                <Button size="icon" variant="ghost" onClick={() => del(c.id)}><Trash size={16} color="#E63946" /></Button>
              </div>
            </div>
            <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-1">معلم الفصل</div>
            <div className="text-sm">{teacherName(c.homeroom_teacher_id)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
