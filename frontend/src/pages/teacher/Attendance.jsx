import { useEffect, useMemo, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { toast } from "sonner";

const STATUS = [
  { v: "present", l: "حاضر", c: "#2A9D8F" },
  { v: "absent", l: "غائب", c: "#E63946" },
  { v: "late", l: "متأخر", c: "#F4A261" },
];

export default function TeacherAttendance() {
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [records, setRecords] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/classes"), api.get("/students")])
      .then(([c, s]) => { setClasses(c.data); setStudents(s.data); if (c.data[0]) setClassId(c.data[0].id); });
  }, []);

  const classStudents = useMemo(() => students.filter((s) => s.class_id === classId), [students, classId]);

  useEffect(() => {
    if (!classId || !date) return;
    api.get(`/attendance?class_id=${classId}`).then(({ data }) => {
      const rec = data.find((d) => d.date === date);
      const map = {};
      (rec?.records || []).forEach((r) => { map[r.student_id] = r.status; });
      setRecords(map);
    });
  }, [classId, date]);

  const setStatus = (sid, st) => setRecords((r) => ({ ...r, [sid]: st }));

  const save = async () => {
    setBusy(true);
    try {
      const recs = classStudents.map((s) => ({ student_id: s.id, status: records[s.id] || "present" }));
      await api.post("/attendance", { class_id: classId, date, records: recs });
      toast.success("تم حفظ الحضور");
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6" data-testid="teacher-attendance-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">تسجيل</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">الحضور والغياب</h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 flex gap-3 flex-wrap items-end">
        <div className="flex-1 min-w-48">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1 block">الفصل</label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger data-testid="att-class"><SelectValue placeholder="اختر فصل" /></SelectTrigger>
            <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="min-w-48">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1 block">التاريخ</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="att-date" />
        </div>
        <Button onClick={save} disabled={busy || !classId} className="bg-[#0A2540] hover:bg-[#0F3A66] py-6" data-testid="save-attendance">
          {busy ? "جارٍ الحفظ..." : "حفظ"}
        </Button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr><th className="p-3 text-start font-bold">الطالب</th><th className="p-3 text-start font-bold">الحالة</th></tr>
          </thead>
          <tbody>
            {classStudents.length === 0 && <tr><td colSpan={2} className="p-8 text-center text-slate-400">لا يوجد طلاب في هذا الفصل</td></tr>}
            {classStudents.map((s) => (
              <tr key={s.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    {STATUS.map((st) => {
                      const active = (records[s.id] || "present") === st.v;
                      return (
                        <button key={st.v} onClick={() => setStatus(s.id, st.v)}
                          data-testid={`status-${s.id}-${st.v}`}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${active ? "text-white" : "bg-white text-slate-700"}`}
                          style={{ background: active ? st.c : undefined, borderColor: active ? st.c : "#cbd5e1" }}>
                          {st.l}
                        </button>
                      );
                    })}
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
