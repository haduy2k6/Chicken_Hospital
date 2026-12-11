import Image from "next/image";
import { useTranslations } from "next-intl";
import { Activity, ShieldCheck, Zap } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";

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
      className="w-full py-12 sm:py-16 px-4 sm:px-[6%] lg:px-[10%] bg-linear-to-br from-sky-200 via-sky-100 to-cyan-50 text-[#003a78]"
    >
      <div className="mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-2 items-center gap-8 md:gap-12 lg:gap-16">
        <div className="relative w-full aspect-1257/1091">
          <Image
            src="/patientS1.svg"
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            loading="lazy"
            alt={t("title")}
            className="object-cover"
          />
        </div>
        <div className="flex flex-col items-start gap-5">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.2] tracking-tight">
            {t("title")}
          </h2>

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-xl">
            {t("subtitle")}
          </p>

          <ul className="flex flex-col gap-3 w-full max-w-xl">
            {FEATURES.map(({ key, Icon }) => (
              <li key={key} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/70 border border-sky-200">
                  <Icon className="size-4 text-[#003a78]" />
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-sm sm:text-base font-semibold">
                    {t(`features.${key}.title`)}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {t(`features.${key}.desc`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              href={APP_ROUTES.SPECIALTIES.CARDIOLOGY}
              className="inline-flex items-center justify-center rounded-full bg-[#003a78] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#002b5c]"
            >
              {t("ctaButton")}
            </Link>
            
          </div>
        </div>
      </div>
    </section>
  );
}