
export const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi';

export const toLocale = (value: unknown): Locale => (LOCALES.includes(value as Locale) ? (value as Locale) : DEFAULT_LOCALE);

const DEV_FRONT_ORIGIN = 'http://localhost:3002';

export function frontOrigin(): string {
  if (process.env.NODE_ENV !== 'production') return DEV_FRONT_ORIGIN;
  const front = process.env.FRONT;
  if (!front) throw new Error('Thiếu biến môi trường FRONT');
  return new URL(front).origin;
}

export const isFrontOrigin = (origin: unknown): boolean => !origin || origin === frontOrigin();

export const frontUrl = (locale: Locale, role?: string): string => `${frontOrigin()}/${locale}${role ? `/${role}` : ''}`;

export function safeFrontRedirect(input: unknown, locale: Locale, fallbackRole?: string): string {
  const base = frontOrigin();
  const fallback = frontUrl(locale, fallbackRole);
  if (typeof input !== 'string') return fallback;
  try {
    const url = new URL(input, base);
    if (url.origin !== base) return fallback;
    const seg = url.pathname.split('/').filter(Boolean)[0];
    if (seg !== 'vi' && seg !== 'en') return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

