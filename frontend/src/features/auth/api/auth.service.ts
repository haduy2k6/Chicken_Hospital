import { API_ROUTES } from "@/src/shared/config/routes.config";
import { http, getAccessToken } from "@/src/shared/api/httpClient";
import { getCurrentLocale } from "@/src/shared/i18n/locale";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { clearSession } from "@/src/features/auth/model/clearSession";
import { notify } from "@/src/shared/model/noticeStore";

const LOGIN_PENDING_KEY = "telehealth_login_pending_v1";
const LOGIN_PENDING_TTL_MS = 10 * 60 * 1000;
const isBrowser = typeof window !== "undefined";

type LoginPending = { at: number; locale: string; returnTo?: string };
type Msg = { en: string; vi: string };

const AUTH_ERRORS = {
  cancelled: { en: "Google sign-in was cancelled. Please try again when you're ready.", vi: "Bạn đã hủy đăng nhập Google. Vui lòng thử lại khi sẵn sàng." },
  invalid_callback: { en: "Google sign-in could not be completed (invalid callback). Please try again.", vi: "Không thể hoàn tất đăng nhập Google (callback không hợp lệ). Vui lòng thử lại." },
  exchange_failed: { en: "Could not verify Google sign-in. Please try again.", vi: "Không thể xác minh đăng nhập Google. Vui lòng thử lại." },
  no_email: { en: "Your Google account did not provide an email address. Please use another account.", vi: "Tài khoản Google không cung cấp email. Vui lòng dùng tài khoản khác." },
  server_error: { en: "Sign-in failed due to a server error. Please try again.", vi: "Đăng nhập thất bại do lỗi hệ thống. Vui lòng thử lại." },
  missing_auth_success: { en: "Sign-in did not complete. If you came back from Google, please try again.", vi: "Đăng nhập chưa hoàn tất. Nếu bạn vừa quay lại từ Google, vui lòng thử lại." },
  session_expired: { en: "Your session has expired. Please sign in with Google again.", vi: "Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập Google để tiếp tục." },
  login_required: { en: "Please sign in with Google to continue.", vi: "Vui lòng đăng nhập bằng Google để tiếp tục." },
  unauthorized: { en: "You do not have permission to continue. Please sign in again.", vi: "Bạn không có quyền tiếp tục. Vui lòng đăng nhập lại." },
  default: { en: "Sign-in failed. Please try again.", vi: "Đăng nhập thất bại. Vui lòng thử lại." },
} as const satisfies Record<string, Msg>;

type AuthErrorCode = keyof typeof AUTH_ERRORS;
const REASON_ALIAS: Record<string, AuthErrorCode> = {
  access_denied: "cancelled",
  no_code: "invalid_callback",
  token_exchange_failed: "exchange_failed",
  upsert_failed: "server_error",
  unauthenticated: "session_expired",
  required: "login_required",
  auth_required: "login_required",
};

function sanitizeReturnTo(value: unknown): string | undefined {
  if (!isBrowser || typeof value !== "string" || !value.startsWith("/")) return undefined;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : undefined;
  } catch {
    return undefined;
  }
}

function readPending(take: boolean): LoginPending | null {
  if (!isBrowser) return null;
  try {
    const raw = sessionStorage.getItem(LOGIN_PENDING_KEY);
    if (!raw) return null;
    if (take) sessionStorage.removeItem(LOGIN_PENDING_KEY);
    const parsed = JSON.parse(raw) as Partial<LoginPending> | null;
    if (!parsed || typeof parsed.at !== "number" || Date.now() - parsed.at > LOGIN_PENDING_TTL_MS) {
      if (!take) sessionStorage.removeItem(LOGIN_PENDING_KEY);
      return null;
    }
    return { at: parsed.at, locale: typeof parsed.locale === "string" ? parsed.locale : getCurrentLocale(), returnTo: sanitizeReturnTo(parsed.returnTo) };
  } catch {
    try { sessionStorage.removeItem(LOGIN_PENDING_KEY); } catch {}
    return null;
  }
}

function normalizeReason(reason?: string | null): AuthErrorCode {
  const key = reason?.trim().toLowerCase();
  if (!key) return "default";
  if (Object.hasOwn(REASON_ALIAS, key)) return REASON_ALIAS[key];
  return Object.hasOwn(AUTH_ERRORS, key) ? (key as AuthErrorCode) : "default";
}

export const authService = {
  loginWithGoogle(returnTo?: string) {
    if (!isBrowser) return;
    const locale = getCurrentLocale();
    const fallback = sanitizeReturnTo(`${window.location.pathname}${window.location.search}`);
    const target = sanitizeReturnTo(returnTo) ?? fallback;
    try {
      sessionStorage.setItem(LOGIN_PENDING_KEY, JSON.stringify({ at: Date.now(), locale, returnTo: target } satisfies LoginPending));
    } catch {}
    window.location.assign(API_ROUTES.AUTH.GOOGLE_LOGIN(locale));
  },

  getLoginPending: () => readPending(false),
  consumeLoginPending: () => readPending(true),
  clearLoginPending() {
    try { sessionStorage.removeItem(LOGIN_PENDING_KEY); } catch {}
  },

  isLoggedIn: () => Boolean(useAuthStore.getState().user || getAccessToken()),

  requireLogin(message?: string) {
    if (authService.isLoggedIn()) return true;
    notify("warning", message ?? authService.messageForReason("login_required"));
    return false;
  },

  messageForReason(reason?: string | null, locale = getCurrentLocale()) {
    return AUTH_ERRORS[normalizeReason(reason)][locale === "en" ? "en" : "vi"];
  },

  async logout() {
    authService.clearLoginPending();
    await http.rawClient.post(API_ROUTES.AUTH.LOGOUT).catch(() => {});
    await clearSession({ broadcast: true });
  },
};