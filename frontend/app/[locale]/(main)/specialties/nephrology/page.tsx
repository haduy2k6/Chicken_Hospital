import { applyLocale } from "@/src/i18n/applyLocale";
import { LazyNephrologyIntakeForm } from "@/src/features/patient/ui/LazyNephrologyIntakeForm";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default async function NephrologySpecialtyPage({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);
  return <SpecialtyPage specialty="nephrology" imageSrc="/nephrology.jpg" ns="Home.Kidney" screening={<LazyNephrologyIntakeForm />} />;
}
