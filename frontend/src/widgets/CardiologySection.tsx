import Image from "next/image";
import { useTranslations } from "next-intl";
import { Activity, ShieldCheck, Zap } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { bodyMuted, bodyMutedSm, ctaPrimary, headingHero, iconBadgeSoft, sectionPy } from "./sectionStyles";

const FEATURES = [
  { key: "cad", Icon: Zap },
  { key: "arrhythmia", Icon: Activity },
  { key: "hypertension", Icon: ShieldCheck },
] as const;

export default function CardiologySection() {
  const t = useTranslations("Home.Cardiology");

  return (
    <section
      id="cardiology"
      className={`w-full ${sectionPy} px-4 sm:px-[6%] lg:px-[10%] bg-linear-to-br from-sky-200 via-sky-100 to-cyan-50 text-brand`}
    >
      <div className="mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-2 items-center gap-8 md:gap-12 lg:gap-16">
        <div className="relative w-full aspect-1257/1091">
          <Image
            src="/cardiology-doctor.webp"
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            loading="lazy"
            alt={t("title")}
            className="object-cover"
          />
        </div>
        <div className="flex flex-col items-start gap-5">
          <h2 className={headingHero}>
            {t("title")}
          </h2>

          <p className={`${bodyMuted} max-w-xl`}>
            {t("subtitle")}
          </p>

          <ul className="flex flex-col gap-3 w-full max-w-xl">
            {FEATURES.map(({ key, Icon }) => (
              <li key={key} className="flex items-start gap-3">
                <span className={iconBadgeSoft}>
                  <Icon className="size-4 text-brand" />
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-sm sm:text-base font-semibold">
                    {t(`features.${key}.title`)}
                  </h3>
                  <p className={bodyMutedSm}>
                    {t(`features.${key}.desc`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              href={APP_ROUTES.SPECIALTIES.CARDIOLOGY}
              className={ctaPrimary}
            >
              {t("ctaButton")}
            </Link>
            
          </div>
        </div>
      </div>
    </section>
  );
}