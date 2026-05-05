import { useEffect, useMemo, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

export default function AdminSchedule() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classId, setClassId] = useState("");
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ day: "الأحد", period: 1, subject_id: "", teacher_id: "" });

  useEffect(() => {
    Promise.all([api.get("/classes"), api.get("/subjects"), api.get("/teachers")])
      .then(([c, s, t]) => { setClasses(c.data); setSubjects(s.data); setTeachers(t.data); if (c.data[0]) setClassId(c.data[0].id); });
  }, []);

  useEffect(() => {
    if (classId) api.get(`/schedule?class_id=${classId}`).then(({ data }) => setItems(data));
    else setItems([]);
  }, [classId]);

  const grid = useMemo(() => {
    const g = {};
    DAYS.forEach((d) => { g[d] = {}; });
    items.forEach((it) => { g[it.day] = g[it.day] || {}; g[it.day][it.period] = it; });
    return g;
  }, [items]);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, class_id: classId };
      if (!payload.teacher_id) delete payload.teacher_id;
      await api.post("/schedule", payload);
      const { data } = await api.get(`/schedule?class_id=${classId}`); setItems(data);
      toast.success("تمت الإضافة"); setOpen(false);
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };
  const del = async (id) => {
    await api.delete(`/schedule/${id}`); setItems(items.filter((i) => i.id !== id));
  };

  const sub = (id) => subjects.find((s) => s.id === id)?.name || "—";
  const tch = (id) => teachers.find((t) => t.id === id)?.name || "";

  return (
    <div className="space-y-6" data-testid="admin-schedule-page">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">جدول</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الجدول الدراسي</h1>
        </div>
        <div className="flex gap-3">
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="w-48" data-testid="schedule-class-select"><SelectValue placeholder="اختر فصل" /></SelectTrigger>
            <SelectContent>
              {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button disabled={!classId} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-schedule-btn">
                <Plus size={16} weight="bold" className="ms-1" /> إضافة حصة
              </Button>
            </DialogTrigger>
            <DialogContent dir="rtl">
              <DialogHeader><DialogTitle className="font-heading">إضافة حصة</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>اليوم</Label>
                    <Select value={form.day} onValueChange={(v) => setForm({ ...form, day: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{DAYS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>الحصة</Label>
                    <Select value={String(form.period)} onValueChange={(v) => setForm({ ...form, period: Number(v) })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{PERIODS.map((p) => <SelectItem key={p} value={String(p)}>الحصة {p}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>المادة</Label>
                  <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                    <SelectTrigger data-testid="schedule-subject"><SelectValue placeholder="اختر مادة" /></SelectTrigger>
                    <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>المعلم (اختياري)</Label>
                  <Select value={form.teacher_id || "none"} onValueChange={(v) => setForm({ ...form, teacher_id: v === "none" ? "" : v })}>
                    <SelectTrigger><SelectValue placeholder="اختر معلم" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">بدون</SelectItem>
                      {teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-schedule">حفظ</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold w-24">اليوم</th>
              {PERIODS.map((p) => <th key={p} className="p-3 text-start font-bold">الحصة {p}</th>)}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((d) => (
              <tr key={d} className="border-b border-slate-100">
                <td className="p-3 font-bold bg-slate-50">{d}</td>
                {PERIODS.map((p) => {
                  const it = grid[d][p];
                  return (
                    <td key={p} className="p-2 align-top min-w-32">
                      {it ? (
                        <div className="bg-[#0A2540]/5 border border-[#0A2540]/20 rounded-md p-2 group relative">
                          <div className="font-bold text-xs">{sub(it.subject_id)}</div>
                          <div className="text-xs text-slate-500 mt-1">{tch(it.teacher_id)}</div>
                          <button onClick={() => del(it.id)} className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition" title="حذف">
                            <Trash size={14} color="#E63946" />
                          </button>
                        </div>
                      ) : <div className="h-12" />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
