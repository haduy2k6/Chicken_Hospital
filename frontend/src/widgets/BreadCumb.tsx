"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { Link, usePathname } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";

const KNOWN_ROUTES = new Set<string>(
  Object.values(APP_ROUTES).flatMap((v) => (typeof v === "string" ? [v] : Object.values(v))),
);

interface BreadcrumbProps {
  path?: string;
  lastLabel?: string;
  className?: string;
  /** "dark" dùng cho banner nền xanh đậm (chữ trắng), "light" cho nền sáng. */
  tone?: "light" | "dark";
}

export default function Breadcrumb({ path, lastLabel, className = "", tone = "light" }: BreadcrumbProps) {
  const t = useTranslations("Home.Breadcrumb");
  const pathname = usePathname();
  const dark = tone === "dark";

  const segments = (path ?? pathname).split("/").filter(Boolean);
  if (segments.length === 0) return null;

  const labelOf = (seg: string) =>
    t.has(`segments.${seg}`) ? t(`segments.${seg}`) : decodeURIComponent(seg).replace(/-/g, " ");

  const linkClass = dark
    ? "font-semibold text-white/90 hover:text-white hover:underline"
    : "font-semibold hover:underline";

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className={`flex flex-wrap items-center gap-2 text-sm ${dark ? "text-white/80" : ""}`}>
        <li>
          <Link href={APP_ROUTES.HOME} className={linkClass}>
            {t("home")}
          </Link>
        </li>

        {segments.map((seg, i) => {
          const isLast = i === segments.length - 1;
          const href = "/" + segments.slice(0, i + 1).join("/");
          const label = isLast && lastLabel ? lastLabel : labelOf(seg);

          return (
            <Fragment key={href}>
              <ChevronRight className={`size-4 shrink-0 ${dark ? "text-white/50" : ""}`} aria-hidden="true" />
              <li>
                {isLast ? (
                  <span aria-current="page" className={dark ? "text-white/65" : "text-slate-400"}>
                    {label}
                  </span>
                ) : KNOWN_ROUTES.has(href) ? (
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                ) : (
                  <span className="font-semibold">{label}</span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}