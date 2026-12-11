import { useTranslations } from "next-intl";
import HeroInteractive from "./HeroInteractive";

export default function HeroSection() {
  const t = useTranslations("Home.HeroSection1");

  return (
    <section className="relative flex min-h-dvh w-full justify-center overflow-hidden px-4 pb-16 pt-24 sm:px-6 lg:px-8">
      <HeroInteractive headline={t("headline")} subheadline={t("subheadline")} />

      <video
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        poster="/thumbnail-doctor.jpg"
        aria-hidden="true"
        className="absolute inset-0 -z-20 size-full object-cover">
        <source src="/videoDesktop.mp4" type="video/mp4" />
      </video>

      <div className="absolute inset-0 -z-10 bg-linear-to-b from-slate-950/45 via-slate-900/35 to-slate-950/55" />
    </section>
  );
}
