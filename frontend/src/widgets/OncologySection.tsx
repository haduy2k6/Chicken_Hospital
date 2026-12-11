import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { Plus } from "lucide-react";

const FAQ_KEYS = ["what_is_npc", "early_detection", "ai_model", "partnership"] as const;

export default function OncologySection() {
  const t = useTranslations("Home.Oncology");

  const ctaBase =
    "shrink-0 whitespace-nowrap px-7 py-3.5 rounded-full border border-[#003a78] text-[#003a78] font-semibold text-sm hover:bg-[#003a78] hover:text-white transition-colors motion-safe:animate-bounce";

  return (
    <section
      id="oncology"
      className="w-full py-12 sm:py-16 px-4 sm:px-[6%] lg:px-[8%] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-10 md:gap-x-12 md:gap-y-16 lg:gap-x-16 bg-blue-50/80"
    >
      <div className="w-[90%] justify-self-start md:w-full md:justify-self-stretch md:col-start-2 md:row-start-1 flex flex-col gap-8">
        <div className="flex flex-col items-start gap-5">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-medium text-[#003a78] leading-[1.2] tracking-tight">
            {t("title")}
          </h2>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
            <p className="text-sm sm:text-[15px] text-[#003a78] leading-relaxed max-w-xl">
              {t("description")}
            </p>
            <Link
              href={APP_ROUTES.SPECIALTIES.ONCOLOGY}
              className={`${ctaBase} hidden lg:inline-flex`}
            >
              {t("ctaButton")}
            </Link>
          </div>
        </div>

        <div>
          {FAQ_KEYS.map((key) => (
            <details key={key} name="oncology-faq" className="group border-b border-slate-200">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-base sm:text-lg text-[#003a78] [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`faq.${key}.question`)}</span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 transition-transform duration-300 group-open:rotate-45">
                  <Plus className="size-4" strokeWidth={2} />
                </span>
              </summary>
              <p className="pb-6 pr-10 text-sm sm:text-base text-slate-600 leading-relaxed">
                {t(`faq.${key}.answer`)}
              </p>
            </details>
          ))}
        </div>
      </div>

      <div className="hidden md:block md:col-start-1 md:row-start-1 md:row-span-2 md:self-stretch">
        <div className="relative w-full aspect-279/546 md:sticky md:top-24">
          <Image
            src="/onlogogy1.svg"
            fill
            sizes="30vw"
            loading="lazy"
            alt={t("connect.title")}
            className="object-cover"
          />
        </div>
      </div>

      <div
        id="oncology-connected"
        className="w-[90%] justify-self-end md:w-full md:justify-self-stretch md:col-start-2 md:row-start-2 flex flex-col items-start gap-5"
      >
        <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-medium text-[#003a78] leading-[1.2] tracking-tight">
          {t("connect.title")}
        </h2>
        <p className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-lg">
          {t("connect.description")}
        </p>
        <Link
          href={APP_ROUTES.SPECIALTIES.ONCOLOGY}
          className={`${ctaBase} mt-2 inline-flex lg:hidden`}
        >
          {t("ctaButton")}
        </Link>
      </div>
    </section>
  );
}