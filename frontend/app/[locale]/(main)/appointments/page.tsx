import { AppointmentsWorkspace } from "@/src/features/patient/ui/AppointmentsWorkspace";
import { Calendar, ShieldCheck, Stethoscope } from "lucide-react";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import { getTranslations } from "next-intl/server";

export default async function AppointmentsPage() {
  const t = await getTranslations("AppointmentsPage");

  return (
    <RoleGate role="patient">
      <main className="min-h-screen bg-slate-50/50 px-4 pb-20 pt-24 sm:px-6 lg:px-8 flex flex-col items-center">
        <div className="w-full max-w-4xl text-center space-y-3.5 mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold uppercase tracking-wide">
            <Calendar className="w-3.5 h-3.5 text-cyan-700" />
            <span>{t("badge")}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            {t("title")}
          </h1>

          <p className="text-xs sm:text-sm md:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed font-normal">
            {t("subtitle")}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs font-semibold text-slate-700">
            <span className="flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> {t("tagSync")}
            </span>
            <span className="flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs">
              <Stethoscope className="w-4 h-4 text-cyan-700" /> {t("tagMulti")}
            </span>
          </div>
        </div>

        <div className="w-full flex justify-center">
          <AppointmentsWorkspace />
        </div>
      </main>
    </RoleGate>
  );
}
