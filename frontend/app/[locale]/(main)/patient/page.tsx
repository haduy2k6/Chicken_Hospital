import { getTranslations } from "next-intl/server";
import { applyLocale } from "@/src/i18n/applyLocale";
import { LazyUploadStep } from "@/src/features/patient/ui/LazyUploadStep";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import PageBanner from "@/src/widgets/PageBanner";
import { pageSurface, contentNarrowCentered } from "@/src/shared/ui/styles";

export default async function PatientPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  const t = await getTranslations("PatientPage");

  return (
    <RoleGate role="patient" allowDoctor>
      <main className={pageSurface}>
        <PageBanner title={t("title")} />
        <div className={contentNarrowCentered}>
          <LazyUploadStep />
        </div>
      </main>
    </RoleGate>
  );
}
