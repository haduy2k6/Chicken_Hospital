import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import Breadcrumb from "./BreadCumb";
import { bannerShell, ctaPrimary, ctaSecondary } from "./sectionStyles";

type Specialty = "oncology" | "nephrology" | "cardiology";

export default function SpecialtyHero({ specialty, imageSrc }: { specialty: Specialty; imageSrc: string }) {
  const t = useTranslations("Home.SpecialtyHero");
  const name = t(`items.${specialty}.name`);

  return (
    <section className="relative w-full overflow-hidden bg-linear-to-r from-sky-100 via-cyan-50 to-white text-brand">
      <div className={`flex flex-col ${bannerShell}`}>
        <Breadcrumb tone="light" />

        <div className="mt-8 grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <span className="inline-flex items-center rounded-md bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-brand shadow-xs">
              {t("badge")}
            </span>

            <h1 className="text-5xl font-extrabold uppercase leading-none tracking-tight sm:text-6xl lg:text-7xl">
              {name}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-brand/80 sm:text-lg">
              {t(`items.${specialty}.description`)}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                href={APP_ROUTES.APPOINTMENTS}
                className={`${ctaPrimary} px-8 py-4 text-sm sm:text-base`}
              >
                {t("bookAppointment")}
              </Link>
              <Link
                href={APP_ROUTES.DOCTORS}
                className={`${ctaSecondary} px-8 py-4 text-sm sm:text-base`}
              >
                {t("findDoctor")}
              </Link>
            </div>
          </div>

          <div className="relative aspect-square w-full overflow-hidden rounded-2xl shadow-lg md:aspect-4/5 lg:aspect-square">
            <Image
              src={imageSrc}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="eager"
              alt={name}
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
