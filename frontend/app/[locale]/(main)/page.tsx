import { applyLocale } from "@/src/i18n/applyLocale";
import HeroSection from "@/src/widgets/HeroSection";
import OncologySection from "@/src/widgets/OncologySection";
import NephrologySection, { InsuranceBanner } from "@/src/widgets/NephrologySection";
import CardiologySection from "@/src/widgets/CardiologySection";
import DoctorBoardSection from "@/src/widgets/DoctorBoardSection";
import WhyChoose from "@/src/widgets/WhyChoose";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  await applyLocale(params);

  return (
    <main>
      <HeroSection />
      <WhyChoose />
      <OncologySection />
      <NephrologySection />
      <InsuranceBanner />
      <CardiologySection />
      <DoctorBoardSection />
    </main>
  );
}
