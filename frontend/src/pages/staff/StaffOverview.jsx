import { useEffect, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { ArrowsLeftRight, Newspaper, Bell } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

const ROLE_INFO = {
  vice_principal: {
    title: "لوحة الوكيل", subtitle: "متابعة التحويلات الواردة من المعلمين",
    primary: { to: "/vice-principal/transfers", label: "التحويلات", icon: ArrowsLeftRight },
  },
  counselor: {
    title: "لوحة الموجه الطلابي", subtitle: "معالجة التحويلات السلوكية والتربوية",
    primary: { to: "/counselor/transfers", label: "التحويلات", icon: ArrowsLeftRight },
  },
  activity_leader: {
    title: "لوحة رائد النشاط", subtitle: "نشر الأخبار والأنشطة والطلاب المتميزين",
    primary: { to: "/activity/news", label: "الأخبار والأنشطة", icon: Newspaper },
  },
};

export default function StaffOverview() {
  const { user } = useAuth();
  const info = ROLE_INFO[user?.role] || ROLE_INFO.vice_principal;
  const [transfers, setTransfers] = useState([]);
  const [news, setNews] = useState([]);

  useEffect(() => {
    if (user?.role !== "activity_leader") api.get("/transfers").then(({ data }) => setTransfers(data));
    if (user?.role === "activity_leader") api.get("/news").then(({ data }) => setNews(data));
  }, [user?.role]);

  const open_count = transfers.filter((t) => t.status === "open").length;
  const I = info.primary.icon;

  return (
    <div className="space-y-6" data-testid="staff-overview">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">مرحباً</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">{info.title}</h1>
        <p className="text-sm text-slate-500 mt-2">{info.subtitle}</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Link to={info.primary.to} className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-widest font-bold text-slate-500">{info.primary.label}</span>
            <I size={20} weight="duotone" color="#0A2540" />
          </div>
          <div className="font-heading text-4xl font-black text-[#0A2540]">
            {user?.role === "activity_leader" ? news.length : open_count}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {user?.role === "activity_leader" ? "منشور" : "قيد المعالجة"}
          </div>
        </Link>

        <div className="bg-[#0A2540] text-white rounded-lg p-5 relative overflow-hidden sm:col-span-2">
          <div className="absolute inset-0 grain opacity-30" />
          <div className="relative">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold text-slate-300 mb-2">
              <Bell size={14} weight="fill" /> ملاحظة
            </div>
            <h3 className="font-heading text-xl font-bold mb-2">صلاحياتك مفعّلة من قبل المدير</h3>
            <p className="text-sm text-slate-200 leading-relaxed">
              ستصلك إشعارات داخل التطبيق عند ورود تحويل جديد أو نشاط مهم. تأكد من معالجتها في الوقت المناسب.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
