"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/src/i18n/routing";

export function MenuHeader({ children }: { children: ReactNode }) {
  const isHome = usePathname() === "/";

  return (
    <header
      data-variant={isHome ? "home" : "page"}
      className={`group/header z-50 h-[10dvh] border-b absolute inset-x-0 top-0 ${
        isHome
          ? " border-white/10 text-white backdrop-blur-sm"
          : " border-slate-200 bg-transparent text-[#003a78]"
      }`}
    >
      {children}
    </header>
  );
}