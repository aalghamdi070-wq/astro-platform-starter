import { useEffect, useRef, useState } from "react";
import api, { formatApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Robot, PaperPlaneRight, User } from "@phosphor-icons/react";
import { toast } from "sonner";

const SUGGESTIONS = [
  "اقترح خطة درس لمادة الرياضيات للصف السابع",
  "كيف أتعامل مع طالب يصعب عليه التركيز؟",
  "أنشئ 5 أسئلة اختبار قصيرة عن النحو العربي",
  "نصائح لتحفيز الطلاب على المشاركة",
];

export default function TeacherAssistant() {
  const sessionId = useRef(localStorage.getItem("ai_session") || `s-${Date.now()}`);
  useEffect(() => { localStorage.setItem("ai_session", sessionId.current); }, []);

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    api.get(`/ai/history/${sessionId.current}`).then(({ data }) => setMessages(data)).catch(() => {});
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = async (msg) => {
    const m = msg ?? text;
    if (!m.trim()) return;
    setText("");
    setMessages((prev) => [...prev, { role: "user", content: m }]);
    setBusy(true);
    try {
      const { data } = await api.post("/ai/chat", { session_id: sessionId.current, message: m });
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "خطأ في المحادثة");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4" data-testid="teacher-assistant-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-[#E63946] mb-2">Claude Sonnet 4.5</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">المساعد الذكي</h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[70vh]">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 bg-[#0A2540]/5 rounded-full flex items-center justify-center mb-4">
                <Robot size={32} weight="duotone" color="#0A2540" />
              </div>
              <h3 className="font-heading text-xl font-bold mb-2">مرحباً! أنا مساعدك التربوي</h3>
              <p className="text-sm text-slate-500 max-w-md mb-6">اسألني أي شيء عن خطط الدروس، إدارة الفصل، تقييم الطلاب، أو نصائح تربوية</p>
              <div className="grid sm:grid-cols-2 gap-2 max-w-2xl w-full">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="text-sm text-start p-3 bg-slate-50 hover:bg-[#0A2540] hover:text-white border border-slate-200 rounded-md transition-colors" data-testid="ai-suggestion">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "justify-start" : ""}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === "user" ? "bg-[#E63946]" : "bg-[#0A2540]"}`}>
                {m.role === "user" ? <User size={16} color="#fff" /> : <Robot size={16} color="#fff" />}
              </div>
              <div className={`rounded-lg p-3 max-w-[80%] text-sm leading-relaxed whitespace-pre-wrap ${m.role === "user" ? "bg-slate-100" : "bg-[#0A2540]/5 border border-[#0A2540]/15"}`}>
                {m.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-[#0A2540] flex items-center justify-center"><Robot size={16} color="#fff" /></div>
              <div className="bg-[#0A2540]/5 rounded-lg p-3 text-sm text-slate-500">يكتب...</div>
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-slate-200 p-4 flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب سؤالك..." disabled={busy} data-testid="ai-input" />
          <Button type="submit" disabled={busy || !text.trim()} className="bg-[#0A2540] hover:bg-[#0F3A66]" data-testid="ai-send">
            <PaperPlaneRight size={16} weight="fill" className="rotate-180" />
          </Button>
        </form>
      </div>
    </div>
  );
}
