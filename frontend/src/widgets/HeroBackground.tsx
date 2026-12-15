"use client";

import { useEffect, useRef } from "react";

/**
 * Video nền của hero: chỉ tải sau khi trang rảnh (hoặc sau 1,2s) và dùng
 * poster tĩnh làm LCP. Người bật "giảm chuyển động" chỉ thấy poster.
 */
export default function HeroBackground() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      video.preload = "auto";
      video.load();
      void video.play().catch(() => {});
    };

    const schedule = () => {
      if (cancelled) return;
      if (window.requestIdleCallback) window.requestIdleCallback(start, { timeout: 3000 });
      else window.setTimeout(start, 1500);
    };

    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
    };
  }, []);

  return (
    <video
      ref={ref}
      loop
      muted
      playsInline
      preload="none"
      poster="/hero-poster.jpg"
      aria-hidden="true"
      className="absolute inset-0 -z-20 size-full object-cover">
      <source src="/videoDesktop.mp4" type="video/mp4" />
    </video>
  );
}
