import { applyLocale } from "@/src/i18n/applyLocale";
import { UploadStep } from "@/src/features/patient/ui/UploadStep";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default async function OncologySpecialtyPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  return <SpecialtyPage specialty="oncology" imageSrc="/oncology.jpg" ns="Home.Oncology" screening={<UploadStep />} />;
}
