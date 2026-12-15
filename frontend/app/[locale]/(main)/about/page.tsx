import { ShieldCheck, Heart, Award, Stethoscope, ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { applyLocale } from "@/src/i18n/applyLocale";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { cardSoft, container6, pageSurface } from "@/src/shared/ui/styles";
import PageBanner from "@/src/widgets/PageBanner";

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  const t = await getTranslations("AboutPage");
  const tOncology = await getTranslations("Home.Oncology");

  const steps = [t.raw("steps.step1"), t.raw("steps.step2"), t.raw("steps.step3"), t.raw("steps.step4")] as {
    step: string; title: string; desc: string;
  }[];

  const pillars = [
    { icon: Heart, iconClass: "bg-rose-50 border-rose-100 text-rose-600", title: t("mission.title"), desc: t("mission.desc"), fill: true },
    { icon: ShieldCheck, iconClass: "bg-cyan-50 border-cyan-100 text-cyan-700", title: t("security.title"), desc: t("security.desc"), fill: false },
    { icon: Stethoscope, iconClass: "bg-slate-100 border-slate-200 text-cyan-800", title: t("doctorCenter.title"), desc: t("doctorCenter.desc"), fill: false },
  ] as const;

  return (
    <main className={pageSurface}>
      <PageBanner title={t("title")} />

      <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {pillars.map(({ icon: Icon, iconClass, title, desc, fill }) => (
            <article key={title} className={`${cardSoft} space-y-3.5 p-6 sm:p-8`}>
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${iconClass}`}>
                <Icon className={`h-6 w-6 ${fill ? "fill-rose-600" : ""}`} />
              </div>
              <h3 className="text-lg font-bold text-slate-900">{title}</h3>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">{desc}</p>
            </article>
          ))}
        </div>

        <section className="space-y-6 rounded-3xl border border-slate-800 bg-brand-ink p-8 text-white shadow-md sm:p-12">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-700 bg-cyan-900/60 px-3 py-1 text-xs font-bold text-cyan-300">
              <Award className="h-3.5 w-3.5" />
              <span>{t("standards.badge")}</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("standards.title")}</h2>
            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">{t("standards.subtitle")}</p>
          </div>

          <div className={`${container6} grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4`}>
            {steps.map((st) => (
              <div key={st.step} className="space-y-2 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xs">
                <div className="text-2xl font-black text-cyan-300">{st.step}</div>
                <h4 className="text-sm font-bold text-white">{st.title}</h4>
                <p className="text-xs leading-relaxed text-slate-300">{st.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="pt-4 text-center">
          <Link href={APP_ROUTES.SPECIALTIES.ONCOLOGY} className="inline-flex items-center gap-2 rounded-full bg-cyan-700 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-800 hover:shadow-md active:scale-95">
            <span>{tOncology("ctaButton")}</span>
            <ArrowRight className="h-4 w-4 text-cyan-200" />
          </Link>
        </div>
      </div>
    </main>
  );
}
