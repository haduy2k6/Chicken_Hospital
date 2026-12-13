import createMiddleware from "next-intl/middleware";
import { NextResponse, NextRequest } from "next/server";
import { routing } from "./src/i18n/routing";

const intl = createMiddleware(routing);

// Bác sĩ xem được mọi trang (kể cả trang bệnh nhân) nhưng không gửi chẩn đoán
// như bệnh nhân — phần gửi bị chặn ở form và API. Chỉ trang bác sĩ mới khóa role.
const LOGIN_REQUIRED = ["/patient", "/appointments"];
const DOCTOR_ONLY = "/doctor";

function stripLocale(pathname: string) {
  const seg = pathname.split("/");
  const maybe = seg[1];
  if (maybe === "vi" || maybe === "en") return { locale: maybe, rest: `/${seg.slice(2).join("/")}`.replace(/\/$/, "") || "/" };
  return { locale: routing.defaultLocale, rest: pathname };
}

const matches = (rest: string, prefix: string) => rest === prefix || rest.startsWith(`${prefix}/`);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { locale, rest } = stripLocale(pathname);
  const role = request.cookies.get("role")?.value;

  if (matches(rest, DOCTOR_ONLY) && role !== "doctor") {
    const target = role === "patient" ? `/${locale}/specialties/oncology` : `/${locale}`;
    const url = new URL(target, request.url);
    if (!role) url.searchParams.set("auth", "required");
    return NextResponse.redirect(url);
  }

  if (!role && LOGIN_REQUIRED.some((prefix) => matches(rest, prefix))) {
    const url = new URL(`/${locale}`, request.url);
    url.searchParams.set("auth", "required");
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  return intl(new NextRequest(request, { headers: requestHeaders }));
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
