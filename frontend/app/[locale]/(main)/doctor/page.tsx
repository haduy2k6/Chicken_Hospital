import { getTranslations } from "next-intl/server";
import { applyLocale } from "@/src/i18n/applyLocale";
import { LazyDoctorWorkspace } from "@/src/features/doctor/ui/LazyDoctorWorkspace";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import PageBanner from "@/src/widgets/PageBanner";
import { pageSurface, contentWide } from "@/src/shared/ui/styles";

export default async function DoctorPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  const t = await getTranslations("DoctorWorkspace");

  return (
    <RoleGate role="doctor">
      <main className={pageSurface}>
        <PageBanner title={t("title")} />
        <div className={contentWide}>
          <LazyDoctorWorkspace />
        </div>
      </main>
    </RoleGate>
  );
}
