import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { ctaPrimary, ctaSecondary, sectionPad } from "./sectionStyles";

type Specialty = "oncology" | "nephrology" | "cardiology";

export default function SpecialtyHero({ specialty, imageSrc }: { specialty: Specialty; imageSrc: string }) {
  const t = useTranslations("Home.SpecialtyHero");
  const name = t(`items.${specialty}.name`);

  return (
    <section className={`${sectionPad} bg-linear-to-tr from-sky-200 via-cyan-50 to-white pb-12 pt-6 text-[#003a78] sm:pb-16`}>
      <div className="mx-auto flex max-w-7xl flex-col gap-8 lg:gap-12">
        <nav aria-label="Breadcrumb">
          <ol className="my-[12dvh] flex flex-wrap items-center gap-2 text-sm">
            <li><Link href={APP_ROUTES.HOME} className="font-semibold hover:underline">{t("breadcrumb.home")}</Link></li>
            <ChevronRight className="size-4" aria-hidden="true" />
            <li className="font-semibold">{t("breadcrumb.specialties")}</li>
            <ChevronRight className="size-4" aria-hidden="true" />
            <li aria-current="page" className="text-slate-400">{name}</li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <span className="rounded-md bg-white px-2.5 py-1.5 text-xs font-bold uppercase tracking-widest">{t("badge")}</span>
            <h1 className="text-5xl font-bold uppercase leading-none tracking-tight sm:text-6xl lg:text-7xl">{name}</h1>
            <p className="max-w-xl text-base leading-relaxed sm:text-lg">{t(`items.${specialty}.description`)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link href={APP_ROUTES.DOCTORS} className={`${ctaPrimary} sm:text-base`}>{t("findDoctor")}</Link>
              <Link href={APP_ROUTES.APPOINTMENTS} className={`${ctaSecondary} sm:text-base`}>{t("bookAppointment")}</Link>
            </div>
          </div>

          <div className="relative aspect-square w-full overflow-hidden rounded-3xl shadow-md md:aspect-4/5 lg:aspect-square">
            <Image src={imageSrc} fill priority sizes="(max-width: 768px) 100vw, 50vw" alt={name} className="object-cover" />
          </div>
        </div>
      </div>
    </section>
  );
}