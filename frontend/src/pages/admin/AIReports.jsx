import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Robot, Sparkle, Printer } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function AdminAIReports() {
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [report, setReport] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get("/students").then(({ data }) => setStudents(data)); }, []);

  const generate = async () => {
    if (!studentId) return toast.error("اختر طالباً أولاً");
    setBusy(true); setReport("");
    try {
      const { data } = await api.post("/ai/report", { student_id: studentId });
      setReport(data.report);
      toast.success("تم توليد التقرير");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "خطأ في التوليد");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6" data-testid="ai-reports-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-2">مدعوم بالذكاء الاصطناعي</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">التقارير الذكية</h1>
        <p className="text-sm text-slate-500 mt-2">يولّد النظام تقارير تربوية شاملة لكل طالب باستخدام Claude Sonnet 4.5</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-64">
            <label className="text-xs font-bold tracking-widest uppercase text-slate-600 mb-1.5 block">اختر الطالب</label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger data-testid="report-student-select"><SelectValue placeholder="اختر الطالب" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={generate} disabled={busy || !studentId} className="bg-[#E63946] hover:bg-[#D90429] py-6 px-6" data-testid="generate-report-btn">
            <Sparkle size={18} weight="fill" className="ms-2" />
            {busy ? "جارٍ التوليد..." : "توليد التقرير"}
          </Button>
        </div>
      </div>

      {report && (
        <div className="bg-slate-50 border border-[#0A2540]/20 rounded-lg p-8 relative overflow-hidden" data-testid="report-output">
          <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-l from-[#E63946] via-[#F4A261] to-[#0A2540]" />
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Robot size={22} weight="duotone" color="#0A2540" />
              <span className="font-heading font-bold">التقرير التربوي</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer size={14} className="ms-1" /> طباعة</Button>
          </div>
          <div className="prose max-w-none whitespace-pre-wrap font-medium text-slate-800 leading-relaxed">{report}</div>
        </div>
      )}
    </div>
  );
}
