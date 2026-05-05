import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, PencilSimple, Trash, Books } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminSubjects() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", code: "", description: "" });

  const load = async () => { const { data } = await api.get("/subjects"); setItems(data); };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm({ name: "", code: "", description: "" }); setOpen(true); };
  const openEdit = (it) => { setEditing(it); setForm({ name: it.name, code: it.code, description: it.description || "" }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/subjects/${editing.id}`, form);
      else await api.post("/subjects", form);
      toast.success(editing ? "تم التحديث" : "تمت الإضافة");
      setOpen(false); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("حذف المادة؟")) return;
    await api.delete(`/subjects/${id}`); toast.success("تم الحذف"); load();
  };

  return (
    <div className="space-y-6" data-testid="admin-subjects-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">المواد</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-subject-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة مادة
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md" dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">{editing ? "تعديل مادة" : "إضافة مادة"}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>اسم المادة</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="subject-name" /></div>
              <div><Label>الرمز</Label><Input required value={form.code} placeholder="مثل: MATH101" onChange={(e) => setForm({ ...form, code: e.target.value })} data-testid="subject-code" /></div>
              <div><Label>الوصف (اختياري)</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-subject">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.length === 0 && <div className="col-span-full p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-lg">لا توجد مواد بعد</div>}
        {items.map((s) => (
          <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-md transition-all" data-testid={`subject-card-${s.id}`}>
            <div className="flex items-start justify-between mb-3">
              <div className="w-10 h-10 bg-[#E63946]/10 rounded-md flex items-center justify-center"><Books size={20} weight="duotone" color="#E63946" /></div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => openEdit(s)}><PencilSimple size={16} /></Button>
                <Button size="icon" variant="ghost" onClick={() => del(s.id)}><Trash size={16} color="#E63946" /></Button>
              </div>
            </div>
            <div className="font-heading text-lg font-bold">{s.name}</div>
            <div className="text-xs text-slate-500 mt-0.5">{s.code}</div>
            {s.description && <p className="text-xs text-slate-600 mt-2 leading-relaxed">{s.description}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
