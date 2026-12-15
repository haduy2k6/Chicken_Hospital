import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { applyLocale } from "@/src/i18n/applyLocale";
import { LazyDoctorDirectory } from "@/src/features/doctor/ui/LazyDoctorDirectory";
import PageBanner from "@/src/widgets/PageBanner";
import { pageSurface, contentCentered } from "@/src/shared/ui/styles";

export default async function DoctorsPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  const t = await getTranslations("DoctorsPage");

  return (
    <main className={pageSurface}>
      <PageBanner
        title={t("title")}
        visual={
          <Image
            src="/doctors-silhouette.webp"
            alt=""
            aria-hidden="true"
            width={900}
            height={976}
            sizes="(max-width: 640px) 128px, (max-width: 768px) 192px, (max-width: 1024px) 256px, (max-width: 1280px) 320px, 380px"
            loading="eager"
            className="block h-auto w-full object-contain object-bottom"
          />
        }
      />
      <div className={contentCentered}>
        <LazyDoctorDirectory />
      </div>
    </main>
  );
}
