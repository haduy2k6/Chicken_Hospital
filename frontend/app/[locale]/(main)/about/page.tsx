import { ShieldCheck, Heart, Award, Stethoscope, ArrowRight } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { getTranslations } from "next-intl/server";

export default async function AboutPage() {
  const t = await getTranslations("AboutPage");
  const tOncology = await getTranslations("Home.Oncology");

  const steps = [
    t.raw("steps.step1"),
    t.raw("steps.step2"),
    t.raw("steps.step3"),
    t.raw("steps.step4"),
  ] as { step: string; title: string; desc: string }[];

  return (
    <main className="min-h-screen bg-slate-50/50 px-4 pb-20 pt-24 sm:px-6 lg:px-8 flex flex-col items-center">
      <div className="w-full max-w-4xl text-center space-y-4 mb-14">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold uppercase tracking-wide">
          <Stethoscope className="w-3.5 h-3.5 text-cyan-700" />
          <span>{t("badge")}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-tight">
          {t("title")}
        </h1>

        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {t("subtitle")}
        </p>
      </div>

      <div className="w-full max-w-5xl space-y-12">
        {/* Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-xs space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <Heart className="w-6 h-6 fill-rose-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">{t("mission.title")}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {t("mission.desc")}
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-xs space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-cyan-50 border border-cyan-100 text-cyan-700 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">{t("security.title")}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {t("security.desc")}
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-xs space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center">
              <Stethoscope className="w-6 h-6 text-cyan-800" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">{t("doctorCenter.title")}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {t("doctorCenter.desc")}
            </p>
          </div>
        </div>

        {/* 4-Step Pathway banner */}
        <div className="bg-[#0F2A4A] rounded-3xl p-8 sm:p-12 text-white space-y-6 shadow-md border border-slate-800">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-900/60 border border-cyan-700 text-xs font-bold text-cyan-300">
              <Award className="w-3.5 h-3.5 text-cyan-300" />
              <span>{t("standards.badge")}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t("standards.title")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              {t("standards.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
            {steps.map((st) => (
              <div key={st.step} className="bg-white/10 backdrop-blur-xs rounded-2xl p-5 border border-white/15 space-y-2">
                <div className="text-2xl font-black text-cyan-300">{st.step}</div>
                <h4 className="font-bold text-sm text-white">{st.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Action Button */}
        <div className="text-center pt-4">
          <Link
            href={APP_ROUTES.SPECIALTIES.ONCOLOGY}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-sm shadow-sm hover:shadow-md transition-all active:scale-95"
          >
            <span>{tOncology("ctaButton")}</span>
            <ArrowRight className="w-4 h-4 text-cyan-200" />
          </Link>
        </div>
      </div>
    </main>
  );
}
