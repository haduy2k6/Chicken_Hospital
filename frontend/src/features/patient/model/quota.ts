import type { QuotaState } from "../types";

export type { QuotaState };
type T = (key: string, values?: Record<string, string | number>) => string;

export const shortId = (id: string) => `#${id.slice(0, 8)}`;

export function blockedMessage(t?: T): string {
  return t
    ? t("quota.blocked")
    : "Bạn đã dùng hết lượt gửi. Hãy xóa một hồ sơ cũ ở trang Lịch khám để gửi hồ sơ mới.";
}
