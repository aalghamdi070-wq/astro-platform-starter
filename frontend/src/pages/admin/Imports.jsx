import ImportPanel from "../../components/ImportPanel";

export default function AdminImports() {
  return (
    <div className="space-y-4" data-testid="admin-imports-page">
      <div>
        <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">استيراد بيانات</div>
        <h1 className="font-heading text-3xl font-black tracking-tight">استيراد من Excel</h1>
        <p className="text-sm text-slate-500 mt-2">أنشئ مئات الحسابات بضغطة واحدة. حمّل القوالب الجاهزة، املأها ثم ارفعها.</p>
      </div>
      <div className="space-y-4">
        <ImportPanel kind="classes" />
        <ImportPanel kind="teachers" />
        <ImportPanel kind="parents" />
        <ImportPanel kind="students" />
        <ImportPanel kind="schedule" />
      </div>
    </div>
  );
}
