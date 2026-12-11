import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./src/i18n/routing";

const intl = createMiddleware(routing);

const PROTECTED: Array<{ prefix: string; role: "doctor" | "patient" }> = [
  { prefix: "/doctor", role: "doctor" },
  { prefix: "/patient", role: "patient" },
  { prefix: "/appointments", role: "patient" },
];

function stripLocale(pathname: string) {
  const seg = pathname.split("/");
  const maybe = seg[1];
  if (maybe === "vi" || maybe === "en") return { locale: maybe, rest: `/${seg.slice(2).join("/")}`.replace(/\/$/, "") || "/" };
  return { locale: routing.defaultLocale, rest: pathname };
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { locale, rest } = stripLocale(pathname);
  const role = request.cookies.get("role")?.value;
  const rule = PROTECTED.find((r) => rest === r.prefix || rest.startsWith(`${r.prefix}/`));

  if (rule && role !== rule.role) {
    const target = role === "doctor" ? `/${locale}/doctor` : role === "patient" ? `/${locale}/patient` : `/${locale}`;
    const url = new URL(target, request.url);
    if (!role) url.searchParams.set("auth", "required");
    return NextResponse.redirect(url);
  }

  return intl(request);
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
