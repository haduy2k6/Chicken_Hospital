const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi';

export const toLocale = (value: unknown): Locale => (LOCALES.includes(value as Locale) ? (value as Locale) : DEFAULT_LOCALE);

const DEV_FRONT_ORIGIN = 'http://localhost:3002';

// Origin được đọc mỗi request (CORS, trusted-origin, redirect). Cache lại để
// không phải parse URL và cấp phát chuỗi mới trên mỗi lượt gọi.
let cachedOrigin: string | undefined;

export function frontOrigin(): string {
  if (cachedOrigin) return cachedOrigin;
  if (process.env.NODE_ENV !== 'production') return (cachedOrigin = DEV_FRONT_ORIGIN);
  const front = process.env.FRONT;
  if (!front) throw new Error('Thiếu biến môi trường FRONT');
  return (cachedOrigin = new URL(front).origin);
}

export const isFrontOrigin = (origin: unknown): boolean => !origin || origin === frontOrigin();

export const frontUrl = (locale: Locale, role?: string): string => {
  if (!role) return `${frontOrigin()}/${locale}`;
  return `${frontOrigin()}/${locale}${role === 'doctor' ? '/doctor' : '/specialties/oncology'}`;
};
