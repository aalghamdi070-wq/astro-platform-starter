import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Clock, CheckCircle, ArrowsLeftRight } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function StaffTransfers() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(null);
  const [resolution, setResolution] = useState("");

  const load = async () => { const { data } = await api.get("/transfers"); setItems(data); };
  useEffect(() => { load(); }, []);

  const openResolve = (t) => { setActive(t); setResolution(""); setOpen(true); };
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/transfers/${active.id}/resolve`, { resolution });
      toast.success("تمت المعالجة"); setOpen(false); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const open_count = items.filter((t) => t.status === "open").length;

  return (
    <div className="space-y-6" data-testid="staff-transfers-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">إدارة</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">التحويلات الواردة</h1>
        <p className="text-sm text-slate-500 mt-1">{open_count} تحويل قيد المعالجة</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {items.length === 0 && <div className="md:col-span-2 p-10 text-center text-slate-400 bg-white border border-slate-200 rounded-lg">لا توجد تحويلات</div>}
        {items.map((t) => (
          <div key={t.id} className="bg-white border border-slate-200 rounded-lg p-5" data-testid={`transfer-${t.id}`}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="font-heading text-lg font-bold flex items-center gap-2"><ArrowsLeftRight size={16} /> {t.student_name}</div>
                <div className="text-xs text-slate-500 mt-1">من: {t.from_user_name} • {new Date(t.created_at).toLocaleDateString("ar")}</div>
              </div>
              {t.status === "open"
                ? <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700"><Clock size={12} weight="fill" /> قيد المعالجة</span>
                : <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700"><CheckCircle size={12} weight="fill" /> تمت المعالجة</span>}
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-sm leading-relaxed whitespace-pre-wrap">{t.reason}</div>
            {t.resolution && (
              <div className="mt-3 bg-emerald-50 border border-emerald-200 rounded-md p-3 text-sm">
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-700 mb-1">المعالجة بواسطة {t.resolved_by_name}</div>
                {t.resolution}
              </div>
            )}
            {t.status === "open" && (
              <div className="mt-3 flex justify-end">
                <Button onClick={() => openResolve(t)} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid={`resolve-${t.id}`}>معالجة التحويل</Button>
              </div>
            )}
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle className="font-heading">معالجة التحويل — {active?.student_name}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-sm whitespace-pre-wrap">{active?.reason}</div>
            <div>
              <label className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1 block">قرار المعالجة</label>
              <textarea required rows={5} value={resolution} onChange={(e) => setResolution(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A2540]"
                data-testid="resolution-text" />
            </div>
            <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="submit-resolution">إرسال</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
