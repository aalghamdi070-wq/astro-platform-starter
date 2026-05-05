import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function TeacherGrades() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ student_id: "", class_id: "", subject_id: "", exam_name: "", score: "", max_score: 100, term: "الفصل الأول" });

  const load = async () => {
    const [c, s, st, g] = await Promise.all([
      api.get("/classes"), api.get("/subjects"), api.get("/students"), api.get("/grades"),
    ]);
    setClasses(c.data); setSubjects(s.data); setStudents(st.data); setGrades(g.data);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/grades", { ...form, score: Number(form.score), max_score: Number(form.max_score) });
      toast.success("تم حفظ الدرجة");
      setOpen(false); setForm({ student_id: "", class_id: "", subject_id: "", exam_name: "", score: "", max_score: 100, term: "الفصل الأول" });
      load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    await api.delete(`/grades/${id}`); toast.success("تم الحذف"); load();
  };

  const stName = (id) => students.find((s) => s.id === id)?.name || "—";
  const subName = (id) => subjects.find((s) => s.id === id)?.name || "—";

  return (
    <div className="space-y-6" data-testid="teacher-grades-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدخال</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الدرجات</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-grade-btn">
              <Plus size={16} className="ms-1" /> إضافة درجة
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">إضافة درجة</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div><Label>الطالب</Label>
                <Select value={form.student_id} onValueChange={(v) => {
                  const stu = students.find((s) => s.id === v);
                  setForm({ ...form, student_id: v, class_id: stu?.class_id || "" });
                }}>
                  <SelectTrigger data-testid="grade-student"><SelectValue placeholder="اختر طالب" /></SelectTrigger>
                  <SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>المادة</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger data-testid="grade-subject"><SelectValue placeholder="اختر مادة" /></SelectTrigger>
                  <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>اسم الاختبار</Label><Input required value={form.exam_name} onChange={(e) => setForm({ ...form, exam_name: e.target.value })} data-testid="grade-exam" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>الدرجة</Label><Input required type="number" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} data-testid="grade-score" /></div>
                <div><Label>من</Label><Input type="number" value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} /></div>
              </div>
              <div><Label>الفصل الدراسي</Label>
                <Select value={form.term} onValueChange={(v) => setForm({ ...form, term: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="الفصل الأول">الفصل الأول</SelectItem>
                    <SelectItem value="الفصل الثاني">الفصل الثاني</SelectItem>
                    <SelectItem value="الفصل الثالث">الفصل الثالث</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-grade">حفظ</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">الطالب</th>
              <th className="p-3 text-start font-bold">المادة</th>
              <th className="p-3 text-start font-bold">الاختبار</th>
              <th className="p-3 text-start font-bold">الدرجة</th>
              <th className="p-3 text-start font-bold">الفصل</th>
              <th className="p-3 text-start font-bold"></th>
            </tr>
          </thead>
          <tbody>
            {grades.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا توجد درجات بعد</td></tr>}
            {grades.map((g) => {
              const pct = Math.round((g.score / g.max_score) * 100);
              return (
                <tr key={g.id} className="border-b border-slate-100">
                  <td className="p-3 font-medium">{stName(g.student_id)}</td>
                  <td className="p-3">{subName(g.subject_id)}</td>
                  <td className="p-3">{g.exam_name}</td>
                  <td className="p-3">
                    <span className="font-bold" style={{ color: pct >= 50 ? "#2A9D8F" : "#E63946" }}>{g.score}</span>
                    <span className="text-slate-500"> / {g.max_score}</span>
                  </td>
                  <td className="p-3">{g.term}</td>
                  <td className="p-3"><Button size="icon" variant="ghost" onClick={() => del(g.id)}><Trash size={16} color="#E63946" /></Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
