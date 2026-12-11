import type { DoctorQueueParams } from "@/src/features/doctor/types";

export const queryKeys = {
  auth: {
    session: () => ["auth", "session"] as const,
  },
  public: {
    doctors: () => ["public", "doctors"] as const,
  },
  patient: {
    root: (userId: string) => ["patient", userId] as const,
    history: (userId = "") => ["patient", userId, "history"] as const,
    availableDoctors: (userId: string, caseId: string, date: string) =>
      ["patient", userId, "available-doctors", caseId, date] as const,
  },
  doctor: {
    root: (userId: string) => ["doctor", userId] as const,
    queueRoot: (userId: string) => ["doctor", userId, "queue"] as const,
    queue: (userId: string, params: DoctorQueueParams) => ["doctor", userId, "queue", params] as const,
    caseDetail: (userId: string, caseId: string) => ["doctor", userId, "case", caseId] as const,
    referralTargets: (userId: string) => ["doctor", userId, "referral-targets"] as const,
    availability: (userId: string, weekStart: string) => ["doctor", userId, "availability", weekStart] as const,
    appointments: (userId: string) => ["doctor", userId, "appointments"] as const,
  },
} as const;