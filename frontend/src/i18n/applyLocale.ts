import { setRequestLocale } from "next-intl/server";

/**
 * Gắn locale của route hiện tại cho lần render này.
 *
 * Khi bật static rendering, next-intl chỉ đọc được locale từ cache của chính
 * scope đang render, nên mỗi page (không chỉ layout) cần gọi hàm này trước khi
 * dùng `getTranslations`/`getMessages`.
 */
export async function applyLocale(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  setRequestLocale(locale);
  return locale;
}
