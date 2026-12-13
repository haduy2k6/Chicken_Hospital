const LOCALES = ['vi', 'en'] as const;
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

export const frontUrl = (locale: Locale, role?: string): string => {
  if (!role) return `${frontOrigin()}/${locale}`;
  return `${frontOrigin()}/${locale}${role === 'doctor' ? '/doctor' : '/specialties/oncology'}`;
};
