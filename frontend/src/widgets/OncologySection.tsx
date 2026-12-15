import Image from "next/image";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { bodyBrand, ctaOutline, headingHeroXl, sectionPad } from "./sectionStyles";

const FAQ_KEYS = ["what_is_npc", "early_detection", "ai_model", "partnership"] as const;

export default function OncologySection() {
  const t = useTranslations("Home.Oncology");
  const cta = `${ctaOutline} shrink-0 whitespace-nowrap motion-safe:animate-bounce`;

  return (
    <section id="oncology" className={`${sectionPad} grid w-full grid-cols-1 gap-10 bg-blue-50/80 py-12 sm:py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-x-12 md:gap-y-16 lg:gap-x-16`}>
      <div className="flex w-[90%] flex-col gap-8 justify-self-start md:col-start-2 md:row-start-1 md:w-full md:justify-self-stretch">
        <div className="flex flex-col items-start gap-5">
          <h2 className={headingHeroXl}>{t("title")}</h2>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
            <p className={`${bodyBrand} max-w-xl`}>{t("description")}</p>
            <Link href={APP_ROUTES.SPECIALTIES.ONCOLOGY} className={`${cta} hidden lg:inline-flex`}>{t("ctaButton")}</Link>
          </div>
        </div>

        <div>
          {FAQ_KEYS.map((key) => (
            <details key={key} name="oncology-faq" className="group border-b border-slate-200">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-base text-brand sm:text-lg [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`faq.${key}.question`)}</span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 transition-transform duration-300 group-open:rotate-45">
                  <Plus className="size-4" strokeWidth={2} />
                </span>
              </summary>
              <p className="pb-6 pr-10 text-sm leading-relaxed text-slate-600 sm:text-base">{t(`faq.${key}.answer`)}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="hidden md:col-start-1 md:row-span-2 md:row-start-1 md:block md:self-stretch">
        <div className="relative aspect-279/546 w-full md:sticky md:top-24">
          <Image src="/oncology-phone.webp" fill sizes="30vw" loading="lazy" alt={t("connect.title")} className="object-cover" />
        </div>
      </div>

      <div id="oncology-connected" className="flex w-[90%] flex-col items-start gap-5 justify-self-end md:col-start-2 md:row-start-2 md:w-full md:justify-self-stretch">
        <h2 className={headingHeroXl}>{t("connect.title")}</h2>
        <p className="max-w-lg text-base leading-relaxed text-slate-700 sm:text-lg">{t("connect.description")}</p>
        <Link href={APP_ROUTES.SPECIALTIES.ONCOLOGY} className={`${cta} mt-2 inline-flex lg:hidden`}>{t("ctaButton")}</Link>
      </div>
    </section>
  );
}