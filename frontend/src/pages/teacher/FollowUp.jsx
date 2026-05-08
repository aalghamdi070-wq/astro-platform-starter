import { useEffect, useMemo, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash, ThumbsUp, ThumbsDown, Note, Hand, Star } from "@phosphor-icons/react";
import { toast } from "sonner";

const KINDS = [
  { v: "behavior_positive", l: "سلوك إيجابي", icon: ThumbsUp, c: "#2A9D8F" },
  { v: "behavior_negative", l: "سلوك سلبي", icon: ThumbsDown, c: "#E63946" },
  { v: "homework", l: "متابعة واجب", icon: Note, c: "#0A2540" },
  { v: "participation", l: "مشاركة صفية", icon: Hand, c: "#F4A261" },
  { v: "motivational", l: "نقاط تحفيزية", icon: Star, c: "#9333EA" },
];

export default function TeacherFollowUp() {
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [records, setRecords] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ kind: "behavior_positive", title: "", notes: "", points: 1 });

  useEffect(() => {
    Promise.all([api.get("/classes"), api.get("/students")])
      .then(([c, s]) => { setClasses(c.data); setStudents(s.data); if (c.data[0]) setClassId(c.data[0].id); });
  }, []);

  const classStudents = useMemo(() => students.filter((s) => s.class_id === classId), [students, classId]);

  const loadRecords = async (sid) => {
    if (!sid) { setRecords([]); return; }
    const { data } = await api.get(`/student-records?student_id=${sid}`); setRecords(data);
  };

  useEffect(() => { loadRecords(studentId); }, [studentId]);

  const openAdd = (sid) => { setStudentId(sid); setForm({ kind: "behavior_positive", title: "", notes: "", points: 1 }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/student-records", { ...form, student_id: studentId, points: Number(form.points) || 0 });
      toast.success("تم التسجيل وسيتم إشعار ولي الأمر");
      setOpen(false); loadRecords(studentId);
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (rid) => { await api.delete(`/student-records/${rid}`); loadRecords(studentId); };

  const studentName = (sid) => students.find((s) => s.id === sid)?.name || "—";
  const kindMeta = (k) => KINDS.find((x) => x.v === k) || KINDS[0];

  return (
    <div className="space-y-6" data-testid="teacher-followup-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">سجل المتابعة</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">متابعة الطلاب</h1>
        <p className="text-sm text-slate-500 mt-1">سجّل السلوك والواجبات والمشاركة. سيصل إشعار فوري لولي الأمر.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 grid sm:grid-cols-2 gap-3">
        <div>
          <Label className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1 block">الفصل</Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger data-testid="fu-class"><SelectValue placeholder="اختر فصل" /></SelectTrigger>
            <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1 block">الطالب</Label>
          <Select value={studentId} onValueChange={setStudentId}>
            <SelectTrigger data-testid="fu-student"><SelectValue placeholder="اختر طالب" /></SelectTrigger>
            <SelectContent>{classStudents.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        {KINDS.map((k) => {
          const I = k.icon;
          return (
            <button
              key={k.v}
              onClick={() => studentId ? openAdd(studentId) : toast.error("اختر طالباً أولاً")}
              className="bg-white border border-slate-200 rounded-lg p-4 flex items-center gap-3 hover:shadow-md hover:-translate-y-0.5 transition-all text-start"
              data-testid={`quick-${k.v}`}
            >
              <div className="w-10 h-10 rounded-md flex items-center justify-center" style={{ background: `${k.c}15` }}>
                <I size={20} weight="duotone" color={k.c} />
              </div>
              <div>
                <div className="font-heading font-bold text-sm">{k.l}</div>
                <div className="text-xs text-slate-500">إضافة سريعة</div>
              </div>
            </button>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle className="font-heading">إضافة سجل — {studentName(studentId)}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div>
              <Label>النوع</Label>
              <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v })}>
                <SelectTrigger data-testid="record-kind"><SelectValue /></SelectTrigger>
                <SelectContent>{KINDS.map((k) => <SelectItem key={k.v} value={k.v}>{k.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>العنوان</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="record-title" /></div>
            <div><Label>تفاصيل (اختياري)</Label>
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full mt-1.5 bg-white border border-slate-300 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A2540]" />
            </div>
            <div><Label>النقاط</Label><Input type="number" value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} data-testid="record-points" /></div>
            <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-record">حفظ + إشعار ولي الأمر</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 font-heading font-bold">سجلات {studentName(studentId)}</div>
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-3 text-start font-bold">النوع</th>
              <th className="p-3 text-start font-bold">العنوان</th>
              <th className="p-3 text-start font-bold">النقاط</th>
              <th className="p-3 text-start font-bold">التاريخ</th>
              <th className="p-3 text-start font-bold"></th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">{studentId ? "لا سجلات بعد" : "اختر طالباً"}</td></tr>}
            {records.map((r) => {
              const k = kindMeta(r.kind); const I = k.icon;
              return (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="p-3"><span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: `${k.c}15`, color: k.c }}><I size={12} weight="fill" /> {k.l}</span></td>
                  <td className="p-3 font-medium">{r.title}{r.notes && <div className="text-xs text-slate-500 mt-0.5">{r.notes}</div>}</td>
                  <td className="p-3 font-bold" style={{ color: r.points >= 0 ? "#2A9D8F" : "#E63946" }}>{r.points >= 0 ? `+${r.points}` : r.points}</td>
                  <td className="p-3 text-slate-500 text-xs">{new Date(r.created_at).toLocaleDateString("ar")}</td>
                  <td className="p-3"><Button size="icon" variant="ghost" onClick={() => del(r.id)}><Trash size={14} color="#E63946" /></Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
