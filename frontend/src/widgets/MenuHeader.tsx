"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/src/i18n/routing";

export function MenuHeader({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Trang chuyên khoa dùng banner sáng nên header cần chữ xanh đậm;
  // các trang còn lại dùng banner xanh đậm nên header chữ trắng.
  const lightBanner = pathname.startsWith("/specialties");

  return (
    <header
      data-variant={lightBanner ? "page" : "home"}
      className={`group/header z-50 h-[10dvh] border-b absolute inset-x-0 top-0 ${
        lightBanner
          ? "border-brand/10 bg-transparent text-brand"
          : "border-white/10 text-white backdrop-blur-sm"
      }`}
    >
      {children}
    </header>
  );
}
