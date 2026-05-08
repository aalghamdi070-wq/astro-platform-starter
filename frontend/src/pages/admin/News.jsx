import { useEffect, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Plus, Trash, Newspaper, Confetti, Star, Megaphone } from "@phosphor-icons/react";
import { toast } from "sonner";

const KIND_OPTIONS = [
  { v: "news", l: "خبر", icon: Newspaper, c: "#0A2540" },
  { v: "activity", l: "نشاط", icon: Confetti, c: "#E63946" },
  { v: "top_student", l: "طالب متميز", icon: Star, c: "#F4A261" },
];

export default function AdminNews({ allowedKinds }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", kind: "news", image_url: "" });
  const kinds = allowedKinds || ["news", "activity", "top_student"];

  const load = async () => { const { data } = await api.get("/news"); setItems(data); };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.image_url) delete payload.image_url;
      await api.post("/news", payload); toast.success("تم النشر");
      setOpen(false); setForm({ title: "", body: "", kind: "news", image_url: "" }); load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const del = async (id) => {
    if (!window.confirm("حذف؟")) return;
    await api.delete(`/news/${id}`); load();
  };

  return (
    <div className="space-y-6" data-testid="news-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-2"><Megaphone size={14} weight="fill" className="inline ms-1" /> منصة الأخبار</div>
          <h1 className="font-heading text-3xl font-black tracking-tight">الأخبار والأنشطة</h1>
          <p className="text-sm text-slate-500 mt-1">عند النشر، يصل إشعار فوري لجميع أولياء الأمور.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="add-news-btn"><Plus size={16} className="ms-1" /> منشور جديد</Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader><DialogTitle className="font-heading">منشور جديد</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div>
                <Label className="mb-2 block">النوع</Label>
                <div className="flex gap-2">
                  {KIND_OPTIONS.filter((k) => kinds.includes(k.v)).map((k) => {
                    const I = k.icon; const on = form.kind === k.v;
                    return (
                      <button type="button" key={k.v} onClick={() => setForm({ ...form, kind: k.v })}
                        className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md border ${on ? "bg-[#0A2540] text-white border-[#0A2540]" : "bg-white border-slate-300"}`}>
                        <I size={16} weight="duotone" /> {k.l}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div><Label>العنوان</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="news-title" /></div>
              <div><Label>المحتوى</Label><textarea required rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full mt-1.5 bg-white border border-slate-300 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A2540]" data-testid="news-body" /></div>
              <div><Label>رابط صورة (اختياري)</Label><Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." /></div>
              <DialogFooter><Button type="submit" className="bg-[#0A2540]" data-testid="save-news">نشر</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {items.length === 0 && <div className="md:col-span-2 p-10 text-center text-slate-400 bg-white border border-slate-200 rounded-lg">لا توجد منشورات بعد</div>}
        {items.map((n) => {
          const k = KIND_OPTIONS.find((x) => x.v === n.kind) || KIND_OPTIONS[0];
          const I = k.icon;
          return (
            <article key={n.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-md transition-all" data-testid={`news-item-${n.id}`}>
              {n.image_url && <img src={n.image_url} alt="" className="w-full h-44 object-cover" />}
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-2" style={{ color: k.c }}>
                  <I size={14} weight="fill" /> {k.l}
                </div>
                <h3 className="font-heading text-xl font-bold mb-2">{n.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{n.body}</p>
                <div className="flex items-center justify-between mt-4 text-xs text-slate-400">
                  <span>{n.author_name} • {new Date(n.created_at).toLocaleString("ar")}</span>
                  <Button size="icon" variant="ghost" onClick={() => del(n.id)} data-testid={`delete-news-${n.id}`}><Trash size={14} color="#E63946" /></Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
