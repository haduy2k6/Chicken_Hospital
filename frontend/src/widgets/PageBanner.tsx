import type { ReactNode } from "react";
import Breadcrumb from "./BreadCumb";
import { bannerShell } from "./sectionStyles";

interface PageBannerProps {
  title: ReactNode;
  visual?: ReactNode;
}

export default function PageBanner({ title, visual }: PageBannerProps) {
  return (
    <section className="relative isolate w-full overflow-hidden bg-linear-to-br from-brand via-brand-mid to-sky-600 text-white min-h-[75dvh]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_85%_0%,rgba(125,211,252,0.35),transparent_60%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/3 -z-10 size-72 rounded-full bg-sky-600/5 blur-3xl"
      />

      <div className={`relative z-10 ${bannerShell}`}>
        <Breadcrumb tone="dark" />

        <div className="mt-14 pb-36 sm:mt-20 sm:pb-0 sm:pr-52 md:pr-72 lg:mt-28 lg:pr-96 xl:pr-108">
          <h1 className="max-w-4xl text-4xl font-extrabold uppercase leading-[1.5] tracking-tight sm:text-5xl lg:text-6xl">
            {title}
          </h1>
        </div>
      </div>

      {visual ? (
        <div className="pointer-events-none absolute bottom-0 right-0 w-32 sm:w-48 md:w-64 lg:w-80 xl:w-95">
       <div className="absolute -left-[30%] -top-[20%] -z-10 size-[30dvw] translate-y-[20dvh] rounded-full bg-white shadow-amber-100 shadow-2xl" />
          {visual}
        </div>
      ) : null}
    </section>
  );
}
