import { Award, ShieldCheck, Stethoscope } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DoctorDirectory } from "@/src/features/doctor/ui/DoctorDirectory";
import { PageHeader } from "@/src/shared/ui/PageHeader";
import { pageShellCenter } from "@/src/shared/ui/styles";

export default async function DoctorsPage() {
  const t = await getTranslations("DoctorsPage");

  return (
    <main className={pageShellCenter}>
      <div className="mb-10">
        <PageHeader
          icon={Award}
          badge={t("badge")}
          title={t("title")}
          subtitle={t("subtitle")}
          tags={[
            { icon: ShieldCheck, label: t("badgeCert") },
            { icon: Stethoscope, label: t("badgeSpec") },
          ]}
        />
      </div>
      <div className="flex w-full justify-center">
        <DoctorDirectory />
      </div>
    </main>
  );
}
