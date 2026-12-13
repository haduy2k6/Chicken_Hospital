import NephrologyIntakeForm from "@/src/features/patient/ui/NephrologyIntakeForm";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default function CardiologySpecialtyPage() {
  // Uses oncology content namespace as in existing page; preserves logic/content mapping.
  return <SpecialtyPage specialty="oncology" imageSrc="/oncology.jpg" ns="Home.Oncology" screening={<NephrologyIntakeForm />} />;
}
