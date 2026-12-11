import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import SpecialtyHero from "@/src/widgets/SpecialtyHero";
import SpecialtyTabs from "@/src/widgets/SpecialtyTabs";
import NephrologyIntakeForm from "@/src/features/patient/ui/NephrologyIntakeForm";

const RISK_KEYS = ["diabetes", "hypertension", "heart", "family", "age", "kidney_injury"] as const;
const SIGN_KEYS = ["foamy_urine", "urination", "swelling", "fatigue", "cramps", "breath"] as const;
const STEP_KEYS = ["intake", "tests", "doctor", "followup"] as const;
const FAQ_KEYS = ["what_is_ckd", "who_should_test", "which_tests", "can_slow"] as const;

const headingCls = "text-3xl sm:text-4xl font-medium tracking-tight text-[#003a78]";
const bodyCls = "text-sm sm:text-base leading-relaxed text-slate-700";
const listCls = "mt-4 flex list-disc flex-col gap-2 pl-5 text-sm sm:text-base text-slate-700 marker:text-[#003a78]";

export default async function NephrologySpecialtyPage() {
  const t = await getTranslations("Home.Kidney");

  const tabs = [
    {
      id: "screening",
      label: t("tabs.screening"),
      content: <NephrologyIntakeForm />,
    },
    {
      id: "about",
      label: t("tabs.about"),
      content: (
        <div className="flex flex-col gap-10">
          <p className={bodyCls}>{t("content.intro")}</p>

          <section className="flex flex-col gap-4">
            <h2 className={headingCls}>{t("content.about.title")}</h2>
            <p className={bodyCls}>{t("content.about.p1")}</p>
            <p className={bodyCls}>{t("content.about.p2")}</p>
          </section>

          <section>
            <h3 className="text-xl sm:text-2xl font-medium text-[#003a78]">{t("content.about.riskTitle")}</h3>
            <ul className={listCls}>
              {RISK_KEYS.map((key) => (
                <li key={key}>{t(`content.about.risks.${key}`)}</li>
              ))}
            </ul>
          </section>
        </div>
      ),
    },
    {
      id: "signs",
      label: t("tabs.signs"),
      content: (
        <section className="flex flex-col gap-4">
          <h2 className={headingCls}>{t("content.signs.title")}</h2>
          <p className={bodyCls}>{t("content.signs.intro")}</p>
          <ul className={listCls}>
            {SIGN_KEYS.map((key) => (
              <li key={key}>{t(`content.signs.items.${key}`)}</li>
            ))}
          </ul>
          <p className={`${bodyCls} mt-2 rounded-2xl bg-sky-50 p-4`}>{t("content.signs.note")}</p>
        </section>
      ),
    },
    {
      id: "expect",
      label: t("tabs.expect"),
      content: (
        <section className="flex flex-col gap-6">
          <h2 className={headingCls}>{t("content.expect.title")}</h2>
          <ol className="flex flex-col gap-6">
            {STEP_KEYS.map((key, i) => (
              <li key={key} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-[#003a78]">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-base sm:text-lg font-semibold text-[#003a78]">
                    {t(`content.expect.steps.${key}.title`)}
                  </h3>
                  <p className={bodyCls}>{t(`content.expect.steps.${key}.desc`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ),
    },
    {
      id: "faq",
      label: t("tabs.faq"),
      content: (
        <section className="flex flex-col gap-4">
          <h2 className={headingCls}>{t("tabs.faq")}</h2>
          <div>
            {FAQ_KEYS.map((key) => (
              <details key={key} name="nephrology-page-faq" className="group border-b border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base sm:text-lg text-[#003a78] [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{t(`faq.${key}.question`)}</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 transition-transform duration-300 group-open:rotate-45">
                    <Plus className="size-4" strokeWidth={2} />
                  </span>
                </summary>
                <p className="pb-5 pr-10 text-sm sm:text-base leading-relaxed text-slate-600">
                  {t(`faq.${key}.answer`)}
                </p>
              </details>
            ))}
          </div>
        </section>
      ),
    },
  ];

  return (
    <main className="min-h-screen w-full flex flex-col">
      <SpecialtyHero specialty="nephrology" imageSrc="/nephrology.jpg" />
      <SpecialtyTabs tabs={tabs} ariaLabel={t("tabs.ariaLabel")} />
    </main>
  );
}