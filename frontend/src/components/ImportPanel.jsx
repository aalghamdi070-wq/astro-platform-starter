import { useState, useRef } from "react";
import api, { API, formatApiError } from "../lib/api";
import { Button } from "./ui/button";
import { FileArrowUp, FileArrowDown, CheckCircle, XCircle } from "@phosphor-icons/react";
import { toast } from "sonner";

const KIND_LABEL = {
  teachers: "المعلمين", students: "الطلاب", classes: "الفصول",
  parents: "أولياء الأمور", schedule: "الجدول",
};

export default function ImportPanel({ kind }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const downloadTemplate = async () => {
    const tok = localStorage.getItem("school_token");
    const res = await fetch(`${API}/templates/${kind}`, { headers: { Authorization: `Bearer ${tok}` } });
    if (!res.ok) { toast.error("تعذر تحميل القالب"); return; }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `template-${kind}.xlsx`; a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setResult(null);
    try {
      const fd = new FormData(); fd.append("file", file);
      const { data } = await api.post(`/import/${kind}`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      setResult(data);
      toast.success(`تم استيراد ${data.created_count} ${KIND_LABEL[kind]}`);
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail) || "فشل الاستيراد"); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ""; }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5" data-testid={`import-panel-${kind}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="font-heading font-bold text-lg">استيراد {KIND_LABEL[kind]}</div>
          <p className="text-sm text-slate-500 mt-1">حمّل القالب أولاً، املأه ثم ارفعه.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadTemplate} data-testid={`download-template-${kind}`}>
            <FileArrowDown size={16} className="ms-1" /> تنزيل القالب
          </Button>
          <Button onClick={() => inputRef.current?.click()} disabled={busy} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid={`upload-${kind}`}>
            <FileArrowUp size={16} className="ms-1" /> {busy ? "جارٍ..." : "رفع ملف Excel"}
          </Button>
          <input ref={inputRef} type="file" accept=".xlsx" hidden onChange={handleFile} />
        </div>
      </div>
      {result && (
        <div className="mt-5 grid sm:grid-cols-2 gap-3">
          <div className="border border-slate-200 rounded-md p-3 bg-emerald-50">
            <div className="flex items-center gap-2 text-emerald-700 font-bold mb-1"><CheckCircle size={16} weight="fill" /> تم إنشاء {result.created_count}</div>
            <ul className="text-xs space-y-1 max-h-40 overflow-y-auto">
              {(result.created || []).slice(0, 20).map((c, i) => (
                <li key={i} className="text-slate-700">{c.name || c.email || JSON.stringify(c)}{c.password ? ` — كلمة المرور: ${c.password}` : ""}</li>
              ))}
            </ul>
          </div>
          <div className="border border-slate-200 rounded-md p-3 bg-rose-50">
            <div className="flex items-center gap-2 text-rose-700 font-bold mb-1"><XCircle size={16} weight="fill" /> تم تخطي {result.skipped_count}</div>
            <ul className="text-xs space-y-1 max-h-40 overflow-y-auto">
              {(result.skipped || []).slice(0, 20).map((c, i) => (
                <li key={i} className="text-slate-700">{c.email || c.name || JSON.stringify(c.row)}{c.reason ? ` — ${c.reason}` : ""}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
