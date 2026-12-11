import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";

type Specialty = "oncology" | "nephrology" | "cardiology";

interface SpecialtyHeroProps {
  specialty: Specialty;
  imageSrc: string;
}

export default function SpecialtyHero({ specialty, imageSrc }: SpecialtyHeroProps) {
  const t = useTranslations("Home.SpecialtyHero");
  const name = t(`items.${specialty}.name`);

  return (
    <section className="w-full px-4 sm:px-[6%] lg:px-[8%] pt-6 pb-12 sm:pb-16 bg-linear-to-tr from-sky-200 via-cyan-50 to-white text-[#003a78]">
      <div className="mx-auto max-w-7xl flex flex-col gap-8 lg:gap-12">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-sm my-[12dvh]">
            <li>
              <Link href={APP_ROUTES.HOME} className="font-semibold hover:underline">
                {t("breadcrumb.home")}
              </Link>
            </li>
            <ChevronRight className="size-4" aria-hidden="true" />
            <li className="font-semibold">{t("breadcrumb.specialties")}</li>
            <ChevronRight className="size-4" aria-hidden="true" />
            <li aria-current="page" className="text-slate-400">
              {name}
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-2 items-center gap-10 lg:gap-16">
          {/* Nội dung */}
          <div className="flex flex-col items-start gap-5">
            <span className="rounded-md bg-white px-2.5 py-1.5 text-xs font-bold uppercase tracking-widest">
              {t("badge")}
            </span>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight leading-none">
              {name}
            </h1>

            <p className="max-w-xl text-base sm:text-lg leading-relaxed">
              {t(`items.${specialty}.description`)}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                href={APP_ROUTES.DOCTORS}
                className="inline-flex items-center justify-center rounded-full bg-[#003a78] px-7 py-3.5 text-sm sm:text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#002b5c]"
              >
                {t("findDoctor")}
              </Link>
              <Link
                href={APP_ROUTES.APPOINTMENTS}
                className="inline-flex items-center justify-center rounded-full bg-sky-300 px-7 py-3.5 text-sm sm:text-base font-semibold text-[#003a78] transition-colors hover:bg-sky-200"
              >
                {t("bookAppointment")}
              </Link>
            </div>
          </div>

          {/* Ảnh */}
          <div className="relative w-full aspect-square md:aspect-4/5 lg:aspect-square overflow-hidden rounded-3xl shadow-md">
            <Image
              src={imageSrc}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              alt={name}
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}