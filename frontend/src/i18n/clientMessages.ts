import type { ComponentProps } from "react";
import type { NextIntlClientProvider } from "next-intl";

type ClientMessages = NonNullable<ComponentProps<typeof NextIntlClientProvider>["messages"]>;

/**
 * Chỉ các namespace thực sự được dùng bởi Client Component mới cần gửi xuống trình duyệt.
 * Server Component vẫn dùng đầy đủ messages từ getRequestConfig.
 *
 * Khi thêm `useTranslations("...")` vào một file có "use client", hãy bổ sung namespace
 * tương ứng vào danh sách này.
 */
const CLIENT_MESSAGE_PATHS = [
  "AppointmentsWorkspace",
  "BookAppointment",
  "CaseDetail",
  "Common",
  "DoctorDirectory",
  "DoctorQueue",
  "DoctorReview",
  "DoctorSchedule",
  "DoctorWorkspace",
  "Home.Breadcrumb",
  "Home.Menu",
  "NephrologyForm",
  "Patient",
] as const;

/**
 * Lấy đúng các nhánh messages cần thiết thay vì gửi toàn bộ catalog xuống client.
 * Giúp giảm kích thước RSC payload/hydration cho mọi trang.
 */
export function pickClientMessages(messages: ClientMessages): ClientMessages {
  const picked: Record<string, unknown> = {};

  for (const path of CLIENT_MESSAGE_PATHS) {
    const parts = path.split(".");
    let source: unknown = messages;
    let target = picked;

    for (let i = 0; i < parts.length; i += 1) {
      if (typeof source !== "object" || source === null) {
        source = undefined;
        break;
      }

      const key = parts[i]!;
      const value = (source as Record<string, unknown>)[key];
      if (value === undefined) {
        source = undefined;
        break;
      }

      if (i === parts.length - 1) {
        target[key] = value;
      } else {
        const nextTarget = (target[key] as Record<string, unknown> | undefined) ?? {};
        target[key] = nextTarget;
        target = nextTarget;
        source = value;
      }
    }
  }

  return picked as ClientMessages;
}
