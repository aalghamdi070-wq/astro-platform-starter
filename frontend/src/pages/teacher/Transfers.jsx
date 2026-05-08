import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, ArrowsLeftRight, CheckCircle, Clock } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function TeacherTransfers() {
  const [students, setStudents] = useState([]);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ student_id: "", target_role: "vice_principal", reason: "" });

  const load = async () => {
    const [s, t] = await Promise.all([api.get("/students"), api.get("/transfers")]);
    setStudents(s.data); setItems(t.data);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/transfers", form);
      toast.success("تم إنشاء التحويل وإشعار الإدارة");
      setOpen(false); setForm({ student_id: "", target_role: "vice_principal", reason: "" }); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const stName = (id) => students.find((s) => s.id === id)?.name || "—";

  return (
    <div className="space-y-6" data-testid="teacher-transfers-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">تحويلات</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">تحويل طالب</h1>
          <p className="text-sm text-slate-500 mt-1">حوّل الطالب للوكيل أو الموجه الطلابي مع توضيح السبب.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#E63946] hover:bg-[#D90429]" data-testid="add-transfer-btn">
              <Plus size={16} className="ms-1" /> تحويل جديد
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><ArrowsLeftRight size={18} /> تحويل طالب</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الطالب</Label>
                <Select value={form.student_id} onValueChange={(v) => setForm({ ...form, student_id: v })}>
                  <SelectTrigger data-testid="transfer-student"><SelectValue placeholder="اختر طالب" /></SelectTrigger>
                  <SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>التحويل إلى</Label>
                <Select value={form.target_role} onValueChange={(v) => setForm({ ...form, target_role: v })}>
                  <SelectTrigger data-testid="transfer-target"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vice_principal">وكيل المدرسة</SelectItem>
                    <SelectItem value="counselor">الموجه الطلابي</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>سبب التحويل</Label>
                <textarea required rows={4} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full mt-1.5 bg-white border border-slate-300 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A2540]"
                  data-testid="transfer-reason" />
              </div>
              <DialogFooter><Button type="submit" className="bg-[#E63946]" data-testid="save-transfer">إرسال التحويل</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">الطالب</th>
              <th className="p-3 text-start font-bold">التحويل لـ</th>
              <th className="p-3 text-start font-bold">السبب</th>
              <th className="p-3 text-start font-bold">الحالة</th>
              <th className="p-3 text-start font-bold">التاريخ</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">لا تحويلات بعد</td></tr>}
            {items.map((t) => (
              <tr key={t.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{t.student_name || stName(t.student_id)}</td>
                <td className="p-3">{t.target_role === "vice_principal" ? "وكيل" : "موجه طلابي"}</td>
                <td className="p-3 text-slate-600 max-w-xs truncate">{t.reason}</td>
                <td className="p-3">
                  {t.status === "open"
                    ? <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700"><Clock size={12} weight="fill" /> قيد المعالجة</span>
                    : <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700"><CheckCircle size={12} weight="fill" /> تمت المعالجة</span>}
                </td>
                <td className="p-3 text-slate-500 text-xs">{new Date(t.created_at).toLocaleDateString("ar")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
