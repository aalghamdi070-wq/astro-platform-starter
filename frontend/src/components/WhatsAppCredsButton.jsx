import { Button } from "./ui/button";
import { WhatsappLogo } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { openWhatsApp, credentialsMessage } from "../lib/whatsapp";
import { toast } from "sonner";

// Sends credentials via WhatsApp Click-to-Chat (uses sender's own phone via wa.me link).
export default function WhatsAppCredsButton({ phone, name, email, password, role, size = "default", className = "" }) {
  const { user } = useAuth();
  const send = () => {
    if (!phone) { toast.error("لا يوجد رقم جوال للمستخدم"); return; }
    const ok = openWhatsApp(phone, credentialsMessage({
      schoolName: user?.school_name, name, email, password, role,
      loginUrl: `${window.location.origin}/login`,
    }));
    if (!ok) toast.error("رقم الجوال غير صالح");
  };
  return (
    <Button onClick={send} size={size} variant="outline"
      className={`bg-[#25D366] text-white hover:bg-[#1da851] border-[#25D366] hover:text-white ${className}`}
      data-testid="whatsapp-send-btn">
      <WhatsappLogo size={16} weight="fill" className="ms-1" /> إرسال عبر واتساب
    </Button>
  );
}
