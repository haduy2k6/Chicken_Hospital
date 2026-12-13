import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import SpecialtyHero from "@/src/widgets/SpecialtyHero";
import SpecialtyTabs, { type SpecialtyTab } from "@/src/widgets/SpecialtyTabs";
import { specialtyBody as body, specialtyHeading as heading, specialtyList as list } from "./sectionStyles";

type Namespace = "Home.Oncology" | "Home.Kidney";
type Specialty = "oncology" | "nephrology";

const RISK_KEYS = ["ebv", "family", "diet", "smoking"] as const;
const SIGN_KEYS = ["blood_mucus", "nasal_block", "ear", "neck_lump", "headache"] as const;
const STEP_KEYS = ["upload", "ai", "doctor", "visit"] as const;
const FAQ_KEYS = ["what_is_npc", "early_detection", "ai_model", "partnership"] as const;

const KIDNEY_RISK = ["diabetes", "hypertension", "heart", "family", "age", "kidney_injury"] as const;
const KIDNEY_SIGN = ["foamy_urine", "urination", "swelling", "fatigue", "cramps", "breath"] as const;
const KIDNEY_STEP = ["intake", "tests", "doctor", "followup"] as const;
const KIDNEY_FAQ = ["what_is_ckd", "who_should_test", "which_tests", "can_slow"] as const;


export async function SpecialtyPage({
  specialty,
  imageSrc,
  ns,
  screening,
}: {
  specialty: Specialty;
  imageSrc: string;
  ns: Namespace;
  screening: React.ReactNode;
}) {
  const t = await getTranslations(ns);
  const isKidney = specialty === "nephrology";
  const riskKeys = isKidney ? KIDNEY_RISK : RISK_KEYS;
  const signKeys = isKidney ? KIDNEY_SIGN : SIGN_KEYS;
  const stepKeys = isKidney ? KIDNEY_STEP : STEP_KEYS;
  const faqKeys = isKidney ? KIDNEY_FAQ : FAQ_KEYS;
  const faqName = `${specialty}-page-faq`;

  const tabs: SpecialtyTab[] = [
    { id: "screening", label: t("tabs.screening"), content: screening },
    {
      id: "about",
      label: t("tabs.about"),
      content: (
        <div className="flex flex-col gap-10">
          <p className={body}>{t("content.intro")}</p>
          <section className="flex flex-col gap-4">
            <h2 className={heading}>{t("content.about.title")}</h2>
            <p className={body}>{t("content.about.p1")}</p>
            <p className={body}>{t("content.about.p2")}</p>
          </section>
          <section>
            <h3 className="text-xl font-medium text-[#003a78] sm:text-2xl">{t("content.about.riskTitle")}</h3>
            <ul className={list}>
              {riskKeys.map((key) => <li key={key}>{t(`content.about.risks.${key}`)}</li>)}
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
          <h2 className={heading}>{t("content.signs.title")}</h2>
          <p className={body}>{t("content.signs.intro")}</p>
          <ul className={list}>
            {signKeys.map((key) => <li key={key}>{t(`content.signs.items.${key}`)}</li>)}
          </ul>
          <p className={`${body} mt-2 rounded-2xl bg-sky-50 p-4`}>{t("content.signs.note")}</p>
        </section>
      ),
    },
    {
      id: "expect",
      label: t("tabs.expect"),
      content: (
        <section className="flex flex-col gap-6">
          <h2 className={heading}>{t("content.expect.title")}</h2>
          <ol className="flex flex-col gap-6">
            {stepKeys.map((key, i) => (
              <li key={key} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-[#003a78]">{i + 1}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-base font-semibold text-[#003a78] sm:text-lg">{t(`content.expect.steps.${key}.title`)}</h3>
                  <p className={body}>{t(`content.expect.steps.${key}.desc`)}</p>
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
          <h2 className={heading}>{t("tabs.faq")}</h2>
          <div>
            {faqKeys.map((key) => (
              <details key={key} name={faqName} className="group border-b border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base text-[#003a78] sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{t(`faq.${key}.question`)}</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 transition-transform duration-300 group-open:rotate-45">
                    <Plus className="size-4" strokeWidth={2} />
                  </span>
                </summary>
                <p className="pb-5 pr-10 text-sm leading-relaxed text-slate-600 sm:text-base">{t(`faq.${key}.answer`)}</p>
              </details>
            ))}
          </div>
        </section>
      ),
    },
  ];

  return (
    <main className="flex min-h-screen w-full flex-col">
      <SpecialtyHero specialty={specialty} imageSrc={imageSrc} />
      <SpecialtyTabs tabs={tabs} ariaLabel={t("tabs.ariaLabel")} />
    </main>
  );
}
