import { UploadStep } from "@/src/features/patient/ui/UploadStep";
import RoleGate from "@/src/features/auth/ui/RoleGate";
import { getTranslations } from "next-intl/server";

export default async function PatientPage() {
  const t = await getTranslations("PatientPage");

  return (
    <RoleGate role="patient">
      <main className="min-h-screen bg-slate-50/50 px-4 pb-16 pt-24 sm:px-6 lg:px-8 flex flex-col items-center">
        <div className="w-full max-w-2xl mb-6 text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {t("title")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-normal">
            {t("subtitle")}
          </p>
        </div>

        <div className="w-full flex justify-center">
          <UploadStep />
        </div>
      </main>
    </RoleGate>
  );
}
