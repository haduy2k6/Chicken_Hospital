interface HttpErrorLike {
  message?: string;
  response?: { status?: number; data?: { message?: string | string[]; code?: string } };
}


export type ErrorTranslate = (key: string, values?: Record<string, string | number>) => string;


const CONFLICT_MESSAGES: Record<string, string> = {
  SLOT_TAKEN: "Khung giờ hẹn đã có lịch hoặc bác sĩ đã đủ 3 ca trong ngày. Hãy chọn giờ khác.",
  VERSION_CONFLICT: "Ca bệnh vừa được cập nhật ở nơi khác. Hãy xem lại nội dung mới rồi gửi lại.",
  QUOTA_BLOCKED: "Bạn đã dùng hết 4 lượt gửi. Hãy xóa một hồ sơ cũ ở trang Lịch khám để gửi hồ sơ mới.",
  CONFIRM_NAME_REQUIRED: "Hồ sơ này đã chuyển tuyến hoặc có lịch khám. Nhập đúng họ tên bạn để xác nhận xóa.",
};

const FALLBACK_MESSAGE = "Đã có lỗi xảy ra";


export function errMsg(err: unknown, fallback = FALLBACK_MESSAGE, t?: ErrorTranslate): string {
  const e = (typeof err === "object" && err !== null ? err : {}) as HttpErrorLike;
  const code = e.response?.data?.code;
  if (code && CONFLICT_MESSAGES[code]) {
    return t ? t(`conflict.${code}`) : CONFLICT_MESSAGES[code];
  }
  const server = e.response?.data?.message;
  if (server) return [server].flat().join(", ");
  return e.message?.trim() || fallback;
}

export const genericErrorMessage = (t?: ErrorTranslate): string => (t ? t("generic") : FALLBACK_MESSAGE);
