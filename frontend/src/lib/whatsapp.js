// WhatsApp Click-to-Chat helpers (https://wa.me)
// Uses the admin's regular phone (no API needed). Opens WhatsApp on click.

export function normalizePhone(raw) {
  if (!raw) return "";
  let p = String(raw).trim().replace(/[\s\-()]/g, "");
  if (p.startsWith("+")) return p.slice(1);
  // Saudi local format starting with 05 or 5 -> +966
  if (p.startsWith("00")) return p.slice(2);
  if (p.startsWith("05")) return "966" + p.slice(1);
  if (p.startsWith("5") && p.length === 9) return "966" + p;
  return p;
}

export function waLink(phone, text) {
  const num = normalizePhone(phone);
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

export function credentialsMessage({ schoolName, name, email, password, role, loginUrl }) {
  const ROLE_AR = {
    teacher: "معلم", parent: "ولي أمر",
    vice_principal: "وكيل", counselor: "موجه طلابي",
    activity_leader: "رائد نشاط", admin: "مدير",
  };
  const r = ROLE_AR[role] || "مستخدم";
  return [
    `السلام عليكم ${name || ""} 🌟`,
    ``,
    `تم إنشاء حسابك في ${schoolName || "نظام إدارة المدرسة"} بصفة *${r}*.`,
    ``,
    `📧 البريد: ${email}`,
    `🔐 كلمة المرور: ${password}`,
    ``,
    `🔗 رابط الدخول: ${loginUrl}`,
    ``,
    `يُنصح بتغيير كلمة المرور بعد أول دخول.`,
  ].join("\n");
}

export function openWhatsApp(phone, text) {
  const url = waLink(phone, text);
  if (!url) return false;
  window.open(url, "_blank", "noopener");
  return true;
}
