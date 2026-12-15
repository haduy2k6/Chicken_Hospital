import { applyLocale } from "@/src/i18n/applyLocale";
import { LazyNephrologyIntakeForm } from "@/src/features/patient/ui/LazyNephrologyIntakeForm";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default async function CardiologySpecialtyPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  // Uses oncology content namespace as in existing page; preserves logic/content mapping.
  return <SpecialtyPage specialty="oncology" imageSrc="/oncology.jpg" ns="Home.Oncology" screening={<LazyNephrologyIntakeForm />} />;
}
