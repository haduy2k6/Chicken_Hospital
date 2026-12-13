import { Calendar, ShieldCheck, Stethoscope } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AppointmentsWorkspace } from "@/src/features/patient/ui/AppointmentsWorkspace";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import { PageHeader } from "@/src/shared/ui/PageHeader";
import { pageShellCenter } from "@/src/shared/ui/styles";

export default async function AppointmentsPage() {
  const t = await getTranslations("AppointmentsPage");

  return (
    <RoleGate role="patient" allowDoctor>
      <main className={pageShellCenter}>
        <div className="mb-10">
          <PageHeader
            icon={Calendar}
            badge={t("badge")}
            title={t("title")}
            subtitle={t("subtitle")}
            tags={[
              { icon: ShieldCheck, label: t("tagSync") },
              { icon: Stethoscope, label: t("tagMulti") },
            ]}
          />
        </div>
        <div className="flex w-full justify-center">
          <AppointmentsWorkspace />
        </div>
      </main>
    </RoleGate>
  );
}
