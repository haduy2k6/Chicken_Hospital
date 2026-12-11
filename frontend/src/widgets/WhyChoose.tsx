import Image from "next/image";
import { useTranslations } from "next-intl";
import { Bot, BrainCircuit, Microscope, Stethoscope } from "lucide-react";

const ITEMS = [
  { key: "ai_screening", Icon: BrainCircuit },
  { key: "facilities", Icon: Microscope },
  { key: "doctors", Icon: Stethoscope },
  { key: "ai_robot", Icon: Bot },
] as const;

export default function WhyChoose() {
  const t = useTranslations("Home.WhyChoose");

  return (
    <section
      id="why-choose"
      className="w-full pt-8 sm:pt-14 px-4 sm:px-[6%] lg:px-[8%] bg-linear-to-b from-blue-50/80 to-white relative"
    >
      <div className="flex flex-col items-start gap-2 mb-8 lg:mb-10">
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-800 tracking-tight">
          {t("title")}
        </h2>
        <span className="h-1 w-28 sm:w-36 rounded-full bg-emerald-400" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-8 lg:gap-16 items-end">

        <div className="relative hidden md:block w-full aspect-12/13 self-end">
          <Image
            src="/s1.svg"
            fill
            sizes="(max-width: 920px) 38vw, 34vw"
            loading="lazy"
            alt={t("title")}
            className="object-contain object-bottom"
          />
        </div>

        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-x-8 sm:gap-y-10 pb-10 sm:pb-14 md:self-start">
          {ITEMS.map(({ key, Icon }) => (
            <article key={key} className="flex flex-col gap-3">
              <Icon className="size-10 sm:size-12 text-blue-600" strokeWidth={1.25} />
              <h3 className="text-base sm:text-xl font-bold text-blue-700 leading-snug">
                {t(`items.${key}.title`)}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t(`items.${key}.description`)}
              </p>
            </article>
          ))}
        </div>
      </div>
            <StatsBanner/>

    </section>
  );
}

import { Activity, Clock, HeartPulse, Users } from "lucide-react";

const STATS = [
  { key: "patient_visits", value: "50.000+", Icon: Activity },
  { key: "staff", value: "500+", Icon: Users },
  { key: "specialties", value: "30+", Icon: HeartPulse },
  { key: "support", value: "24/7", Icon: Clock },
] as const;

 function StatsBanner() {
  const t = useTranslations("Home.Stats");

  return (
    <div className="w-full px-4 sm:px-[4%] lg:px-[6%] py-[3%]">
      <div className="rounded-3xl bg-linear-to-br from-[#002b5c] via-[#003366] to-[#00508f] px-6 py-12 sm:px-10 sm:py-16 lg:py-20">
        <h2 className="mx-auto max-w-3xl text-center text-3xl sm:text-5xl font-medium text-white leading-[1.2] tracking-tight">
          {t("title")}
        </h2>

        <div className="mt-10 sm:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10 max-w-6xl mx-auto">
          {STATS.map(({ key, value, Icon }) => (
            <div key={key} className="flex items-center gap-4">
              <div className="flex size-20 sm:size-24 shrink-0 items-center justify-center rounded-full border border-sky-400/20 bg-white/3">
                <Icon className="size-8 sm:size-9 text-amber-400" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-3xl sm:text-4xl font-light text-white leading-none tracking-tight">
                  {value}
                </p>
                <p className="mt-2 text-sm text-sky-200 leading-snug">{t(`items.${key}`)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}