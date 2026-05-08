import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, PencilSimple, Trash, Copy, CheckCircle, Lock, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import WhatsAppCredsButton from "../../components/WhatsAppCredsButton";

export default function AdminStudents() {
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [parents, setParents] = useState([]);
  const [open, setOpen] = useState(false);
  const [credsOpen, setCredsOpen] = useState(false);
  const [creds, setCreds] = useState(null);
  const [editing, setEditing] = useState(null);
  const [parentMode, setParentMode] = useState("existing"); // existing | new
  const [form, setForm] = useState(emptyForm());

  function emptyForm() {
    return {
      name: "", class_id: "", parent_id: "", date_of_birth: "", gender: "ذكر",
      parent_name: "", parent_email: "", parent_password: "", parent_phone: "",
    };
  }

  const load = async () => {
    const [s, c, p] = await Promise.all([api.get("/students"), api.get("/classes"), api.get("/parents")]);
    setItems(s.data); setClasses(c.data); setParents(p.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(emptyForm()); setParentMode("existing"); setOpen(true); };
  const openEdit = (it) => {
    setEditing(it);
    setForm({ ...emptyForm(), name: it.name, class_id: it.class_id || "", parent_id: it.parent_id || "",
              date_of_birth: it.date_of_birth || "", gender: it.gender || "ذكر" });
    setParentMode("existing");
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name, class_id: form.class_id || null,
        date_of_birth: form.date_of_birth || null, gender: form.gender,
      };
      if (parentMode === "existing") {
        if (form.parent_id) payload.parent_id = form.parent_id;
      } else {
        if (form.parent_email) {
          payload.parent_name = form.parent_name;
          payload.parent_email = form.parent_email;
          payload.parent_password = form.parent_password || undefined;
          payload.parent_phone = form.parent_phone || undefined;
        }
      }
      let res;
      if (editing) res = await api.put(`/students/${editing.id}`, payload);
      else res = await api.post("/students", payload);
      toast.success(editing ? "تم التحديث" : "تمت الإضافة");
      setOpen(false);
      // If parent was created, show creds
      if (!editing && res.data.generated_parent_password) {
        setCreds({
          email: res.data.parent_email, password: res.data.generated_parent_password,
          phone: form.parent_phone, name: form.parent_name, role: "parent",
        });
        setCredsOpen(true);
      }
      load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("هل تريد حذف الطالب؟")) return;
    await api.delete(`/students/${id}`); toast.success("تم الحذف"); load();
  };

  const className = (cid) => classes.find((c) => c.id === cid)?.name || "—";
  const parentName = (pid) => parents.find((p) => p.id === pid)?.name || "—";

  return (
    <div className="space-y-6" data-testid="admin-students-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الطلاب</h1>
          <p className="text-sm text-slate-500 mt-1">عند إضافة طالب يمكنك ربطه بولي أمر موجود أو إنشاء حساب جديد لولي أمره.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-student-btn">
              <Plus size={16} weight="bold" className="ms-1" /> إضافة طالب
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto" dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">{editing ? "تعديل طالب" : "إضافة طالب"}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الاسم</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="student-name" /></div>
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

              <div className="pt-3 border-t border-slate-200">
                <Label className="block mb-2">ولي الأمر</Label>
                <div className="flex gap-2 mb-3">
                  <button type="button" onClick={() => setParentMode("existing")}
                    className={`flex-1 px-3 py-2 rounded-md text-sm border ${parentMode === "existing" ? "bg-[#0A2540] text-white border-[#0A2540]" : "bg-white border-slate-300"}`}
                    data-testid="parent-mode-existing">اختيار من القائمة</button>
                  <button type="button" onClick={() => setParentMode("new")}
                    className={`flex-1 px-3 py-2 rounded-md text-sm border ${parentMode === "new" ? "bg-[#0A2540] text-white border-[#0A2540]" : "bg-white border-slate-300"}`}
                    data-testid="parent-mode-new">إنشاء حساب جديد</button>
                </div>
                {parentMode === "existing" ? (
                  <Select value={form.parent_id || "none"} onValueChange={(v) => setForm({ ...form, parent_id: v === "none" ? "" : v })}>
                    <SelectTrigger data-testid="parent-select"><SelectValue placeholder="اختر ولي أمر" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">بدون</SelectItem>
                      {parents.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.email})</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="space-y-2">
                    <Input placeholder="اسم ولي الأمر" value={form.parent_name} onChange={(e) => setForm({ ...form, parent_name: e.target.value })} data-testid="parent-name" />
                    <Input type="email" placeholder="البريد الإلكتروني" value={form.parent_email} onChange={(e) => setForm({ ...form, parent_email: e.target.value })} data-testid="parent-email" />
                    <Input type="text" placeholder="كلمة مرور (تترك فارغة للتوليد التلقائي)" value={form.parent_password} onChange={(e) => setForm({ ...form, parent_password: e.target.value })} data-testid="parent-password" />
                    <Input placeholder="الجوال (اختياري)" value={form.parent_phone} onChange={(e) => setForm({ ...form, parent_phone: e.target.value })} />
                  </div>
                )}
              </div>

              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-student">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">الاسم</th>
              <th className="p-3 text-start font-bold">الفصل</th>
              <th className="p-3 text-start font-bold">ولي الأمر</th>
              <th className="p-3 text-start font-bold">الجنس</th>
              <th className="p-3 text-start font-bold">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا يوجد طلاب بعد</td></tr>}
            {items.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3">{className(s.class_id)}</td>
                <td className="p-3 text-slate-600">{parentName(s.parent_id)}</td>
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

      {/* Generated credentials dialog */}
      <Dialog open={credsOpen} onOpenChange={setCredsOpen}>
        <DialogContent dir="rtl" data-testid="creds-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <CheckCircle size={20} weight="fill" color="#2A9D8F" /> تم إنشاء حساب ولي الأمر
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
