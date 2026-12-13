import NephrologyIntakeForm from "@/src/features/patient/ui/NephrologyIntakeForm";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default function NephrologySpecialtyPage() {
  return <SpecialtyPage specialty="nephrology" imageSrc="/nephrology.jpg" ns="Home.Kidney" screening={<NephrologyIntakeForm />} />;
}
