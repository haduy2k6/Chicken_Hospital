import { getTranslations } from "next-intl/server";
import { applyLocale } from "@/src/i18n/applyLocale";
import { AppointmentsWorkspace } from "@/src/features/patient/ui/AppointmentsWorkspace";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import PageBanner from "@/src/widgets/PageBanner";
import { pageSurface, contentCentered } from "@/src/shared/ui/styles";

export default async function AppointmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  const t = await getTranslations("AppointmentsPage");

  return (
    <RoleGate role="patient" allowDoctor>
      <main className={pageSurface}>
        <PageBanner title={t("title")} />
        <div className={contentCentered}>
          <AppointmentsWorkspace />
        </div>
      </main>
    </RoleGate>
  );
}
