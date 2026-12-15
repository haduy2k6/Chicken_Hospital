"use client";

import { useEffect, useRef } from "react";

type Props = {
  headline: string;
  subheadline: string;
};

export default function HeroInteractive({ headline, subheadline }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const title = root.current?.querySelector("h1");
    if (!title) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let split: { revert: () => void } | undefined;

    // GSAP + SplitText chỉ được tải sau khi hero đã hiển thị, giảm JS ban đầu.
    void (async () => {
      const [{ gsap }, { SplitText }] = await Promise.all([
        import("gsap"),
        import("gsap/SplitText"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(SplitText);
      const instance = SplitText.create(title, { type: "words,chars", charsClass: "hero-char" });
      split = instance;

      gsap.from(instance.chars, {
        opacity: 0,
        yPercent: 40,
        duration: 0.7,
        ease: "power2.out",
        stagger: 0.012,
        clearProps: "opacity,transform",
        onComplete: () => instance.revert(),
      });
    })();

    return () => {
      cancelled = true;
      split?.revert();
    };
  }, [headline]);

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
