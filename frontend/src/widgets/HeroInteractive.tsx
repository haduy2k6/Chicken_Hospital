"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText, useGSAP);

type Props = {
  headline: string;
  subheadline: string;
};

export default function HeroInteractive({ headline, subheadline }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const title = root.current?.querySelector("h1");
      if (!title) return;

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion) return;

      const split = SplitText.create(title, { type: "words,chars", charsClass: "hero-char" });
      gsap.from(split.chars, {
        opacity: 0,
        yPercent: 40,
        duration: 0.7,
        ease: "power2.out",
        stagger: 0.012,
        clearProps: "opacity,transform",
        onComplete: () => split.revert(),
      });

      return () => split.revert();
    },
    { scope: root, dependencies: [headline] },
  );

  return (
   <div ref={root} className="absolute z-10 w-3/4 max-w-5xl bottom-[10dvh] left-[2dvw]">
    <h1 className="text-balance text-3xl font-black tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-6xl">
      {headline}
    </h1>
    <p className="max-w-2xl text-pretty text-sm leading-relaxed text-white/90 drop-shadow-sm sm:text-base md:text-lg">
      {subheadline}
    </p>
  </div>
  );
}
