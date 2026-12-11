import HeroSection from "@/src/widgets/HeroSection";
import OncologySection from "@/src/widgets/OncologySection";
import NephrologySection, { InsuranceBanner } from "@/src/widgets/NephrologySection";
import CardiologySection from "@/src/widgets/CardiologySection";
import DoctorBoardSection from "@/src/widgets/DoctorBoardSection";
import WhyChoose from "@/src/widgets/WhyChoose";

export default function Home() {
  return (
    <main className="">
      <HeroSection />
      <WhyChoose/>
      <OncologySection />

      <NephrologySection />
      <InsuranceBanner />
      <CardiologySection />

      <DoctorBoardSection />
    </main>
  );
}
