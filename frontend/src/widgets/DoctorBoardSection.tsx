import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { Bandage, Dna, Pill, Play } from "lucide-react";
import { headingDisplay, sectionPadWide, sectionPy } from "./sectionStyles";

const { ONCOLOGY, NEPHROLOGY, CARDIOLOGY } = APP_ROUTES.SPECIALTIES;

const COLUMNS = [
  {
    key: "symptoms",
    Icon: Bandage,
    moreHref: CARDIOLOGY,
    items: [
      { key: "chest_pain", href: CARDIOLOGY },
      { key: "palpitations", href: CARDIOLOGY },
      { key: "swollen_legs", href: NEPHROLOGY },
      { key: "flank_pain", href: NEPHROLOGY },
      { key: "neck_lump", href: ONCOLOGY },
    ],
  },
  {
    key: "conditions",
    Icon: Dna,
    moreHref: NEPHROLOGY,
    items: [
      { key: "nasopharyngeal_cancer", href: ONCOLOGY },
      { key: "ckd", href: NEPHROLOGY },
      { key: "kidney_stones", href: NEPHROLOGY },
      { key: "nephrotic_syndrome", href: NEPHROLOGY },
      { key: "hypertension", href: CARDIOLOGY },
    ],
  },
  {
    key: "treatments",
    Icon: Pill,
    moreHref: ONCOLOGY,
    items: [
      { key: "egfr_test", href: NEPHROLOGY },
      { key: "nasal_endoscopy", href: ONCOLOGY },
      { key: "ecg", href: CARDIOLOGY },
      { key: "kidney_ultrasound", href: NEPHROLOGY },
      { key: "dialysis", href: NEPHROLOGY },
    ],
  },
] as const;

export default function HealthLibrarySection() {
  const t = useTranslations("Home.HealthLibrary");

  return (
    <section
      id="health-library"
      className={`${sectionPadWide} ${sectionPy} bg-white text-[#003a78]`}
    >
      <div className="mx-auto max-w-7xl flex flex-col gap-8 sm:gap-12">
        <h2 className={headingDisplay}>
          {t("title")}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-8">
          {COLUMNS.map(({ key, Icon, items, moreHref }) => (
            <article
              key={key}
              className="flex flex-col rounded-3xl border border-slate-200 bg-white p-2.5"
            >
              <div className="flex items-center gap-4 rounded-2xl bg-linear-to-br from-sky-200 via-sky-50 to-white px-5 py-6 sm:px-7 sm:py-8">
                <span className="flex size-14 sm:size-18 shrink-0 items-center justify-center rounded-2xl bg-white shadow-xs">
                  <Icon className="size-6 sm:size-8" strokeWidth={1.5} />
                </span>
                <h3 className="text-2xl sm:text-3xl font-medium tracking-tight">
                  {t(`columns.${key}.title`)}
                </h3>
              </div>

              {/* Danh sách */}
              <ul className="flex flex-col px-3 sm:px-5 pt-2">
                {items.map((item) => (
                  <li key={item.key} className="border-b border-slate-300/80">
                    <Link
                      href={item.href}
                      className="group flex items-center justify-between gap-3 py-4 text-sm sm:text-[15px] transition-colors hover:text-sky-700"
                    >
                      <span>{t(`columns.${key}.items.${item.key}`)}</span>
                      <Play className="size-2.5 shrink-0 fill-sky-400 text-sky-400 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>

              <Link
                href={moreHref}
                className="group mt-auto inline-flex items-center gap-3 px-3 sm:px-5 py-5 text-sm sm:text-[15px] font-semibold"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-sky-200 transition-transform duration-300 group-hover:scale-110">
                  <Play className="size-2.5 fill-[#003a78] text-[#003a78]" />
                </span>
                <span>{t("viewMore")}</span>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}