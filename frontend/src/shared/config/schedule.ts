export const VN_TZ = "Asia/Ho_Chi_Minh";

/** Khung giờ tái khám cố định (giờ VN) - dùng chung doctor/patient. */
export const FOLLOW_UP_HOURS = [8, 9, 10, 14, 15, 16] as const;
export const FOLLOW_UP_MAX_DAYS = 90;

/** Ca đặt lịch (đồng bộ với backend schedule). */
export const WORK_SESSIONS = ["morning", "afternoon"] as const;
export type WorkSession = (typeof WORK_SESSIONS)[number];
export const BOOKING_MAX_DAYS = 14;
