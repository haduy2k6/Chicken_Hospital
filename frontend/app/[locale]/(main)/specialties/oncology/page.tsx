import { UploadStep } from "@/src/features/patient/ui/UploadStep";
import { SpecialtyPage } from "@/src/widgets/SpecialtyPage";

export default function OncologySpecialtyPage() {
  return <SpecialtyPage specialty="oncology" imageSrc="/oncology.jpg" ns="Home.Oncology" screening={<UploadStep />} />;
}
