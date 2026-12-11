import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { Activity, ArrowRight, CheckCircle2 } from "lucide-react";

const KEYS = ["ckd", "stone", "nephrotic"] as const;
const IMAGES = ["/than1.jpg", "/than2.jpg", "/than3.jpg"];

export default function NephrologySection() {
  const t = useTranslations("Home.Kidney");

  return (
    <section
      id="nephrology"
      className="w-full py-12 sm:py-16 px-4 sm:px-[6%] lg:px-[8%] flex flex-col items-center gap-10 lg:gap-14 bg-linear-to-b from-white via-blue-50/80 to-yellow-50 text-[#003a78]"
    >
      <header className="w-full max-w-5xl flex flex-col items-start gap-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-100 text-[#003a78] text-xs font-semibold tracking-wide uppercase">
          <Activity className="size-3.5" />
          <span>{t("badge")}</span>
        </div>

        <div className="flex flex-col items-start gap-3">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.2] tracking-tight">
            {t("title")}
          </h2>
          <span className="h-1 w-36 rounded-full bg-sky-400" />
        </div>

        <p className="text-sm sm:text-[15px] leading-relaxed max-w-2xl">
          {t("subtitle")}
        </p>
      </header>

      <div className="w-full max-w-5xl flex flex-col gap-8 md:gap-20">
        {KEYS.map((key, i) => {
          const reverse = i % 2 === 1;

          return (
            <article
              key={key}
              className="group grid grid-cols-1 md:grid-cols-2 items-center gap-0 md:gap-12 lg:gap-16 overflow-hidden rounded-2xl bg-white/70 shadow-sm md:overflow-visible md:rounded-none md:bg-transparent md:shadow-none"
            >
              <div
                className={`relative aspect-16/10 w-full overflow-hidden bg-slate-100 md:rounded-2xl md:shadow-md ${
                  reverse ? "md:order-2" : ""
                }`}
              >
                <Image
                  src={IMAGES[i]}
                  alt={t(`cards.${key}.name`)}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/70 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 inline-flex items-center gap-2 text-sm sm:text-base font-medium text-white">
                  <span className="flex size-7 items-center justify-center rounded-full bg-cyan-600 ring-2 ring-cyan-300/60">
                    <Activity className="size-3.5 text-white" />
                  </span>
                  {t(`cards.${key}.tag`)}
                </span>
              </div>

              <div
                className={`flex flex-col items-start gap-4 p-6 sm:p-8 md:p-0 ${
                  reverse ? "md:order-1" : ""
                }`}
              >
                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-medium text-[#003a78] leading-[1.2] tracking-tight">
                  {t(`cards.${key}.name`)}
                </h3>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {t(`cards.${key}.shortDesc`)}
                </p>

                <ul className="space-y-1.5 text-sm text-slate-700">
                  {(["feature1", "feature2"] as const).map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{t(`cards.${key}.${f}`)}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={APP_ROUTES.SPECIALTIES.NEPHROLOGY}
                  className="group/cta mt-2 inline-flex items-center gap-3 text-sm sm:text-base font-bold text-[#003a78]"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-cyan-100 transition-transform duration-300 group-hover/cta:translate-x-1">
                    <ArrowRight className="size-4" />
                  </span>
                  <span>{t("cardCta")}</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}


import { ShieldCheck } from "lucide-react";

export function InsuranceBanner() {
  const t = useTranslations("Home.Insurance");

  return (
    <div className="w-full px-4 sm:px-[4%] lg:px-[6%] py-8 sm:py-12 bg-yellow-50">
      <div className="mx-auto max-w-6xl rounded-3xl bg-linear-to-br from-yellow-50 via-yellow-200 to-yellow-400 px-6 py-10 sm:px-10 md:py-12 lg:px-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6 min-w-0">
          <span className="flex size-16 sm:size-20 shrink-0 items-center justify-center rounded-3xl bg-amber-300/70">
            <ShieldCheck className="size-9 sm:size-11 text-amber-500" strokeWidth={2} />
          </span>

          <div className="flex flex-col gap-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#003a78] leading-tight tracking-tight">
              {t("title")}
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-800 leading-relaxed">
              {t("description")}
            </p>
          </div>
        </div>

        <Link
          href={APP_ROUTES.SPECIALTIES.NEPHROLOGY}
          className="shrink-0 inline-flex items-center justify-center rounded-full bg-[#003a78] px-8 py-4 text-sm sm:text-base font-semibold text-white shadow-sm transition-all hover:bg-[#002b5c] hover:shadow-md"
        >
          {t("ctaButton")}
        </Link>
      </div>
    </div>
  );
}