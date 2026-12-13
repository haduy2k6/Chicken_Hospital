import { getTranslations } from "next-intl/server";
import { UploadStep } from "@/src/features/patient/ui/UploadStep";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import { containerNarrow, pageShellCenter } from "@/src/shared/ui/styles";

export default async function PatientPage() {
  const t = await getTranslations("PatientPage");

  return (
    <RoleGate role="patient" allowDoctor>
      <main className={pageShellCenter}>
        <div className={`${containerNarrow} mb-6 space-y-2 text-center`}>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{t("title")}</h1>
          <p className="text-xs font-normal text-slate-600 sm:text-sm">{t("subtitle")}</p>
        </div>
        <div className="flex w-full justify-center">
          <UploadStep />
        </div>
      </main>
    </RoleGate>
  );
}
