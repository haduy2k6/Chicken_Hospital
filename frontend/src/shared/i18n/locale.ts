export type Locale = "en" | "vi";
export function getLocaleFromPath(pathname: string): Locale {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "vi";
}

export function getCurrentLocale(): Locale {
  return typeof window === "undefined" ? "vi" : getLocaleFromPath(window.location.pathname);
}
