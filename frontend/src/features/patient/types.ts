export type CaseStatus = "pending" | "reviewed" | "escalated";
export type AppointmentStatus = "scheduled" | "confirmed" | "cancelled" | "completed" | "no_show";
export interface PatientSubmissionPayload {
  specialty: string;
  files: File[];
  formValues: Record<string, string>;
}

export interface PatientSubmissionResponse {
  profileId: string;
  diagnosisId: string;
  message?: string;
}

export interface PatientHistoryReview {
  decision: "reviewed" | "escalated";
  notes: string;
  reviewedAt: string;
  doctorName: string | null;
  hospital: string | null;
}

export interface PatientHistoryReferral {
  id: string;
  reason: string;
  targetLabel: string | null;
}

export interface PatientHistoryAppointment {
  id: string;
  scheduledAt: string;
  status: AppointmentStatus;
  doctorName: string | null;
  hospital: string | null;
  note: string | null;
}

export interface PatientHistoryItem {
  id: string;
  submissionDate: string;
  status: CaseStatus;
  specialtyCode: string | null;
  specialtyName: string | null;
  review: PatientHistoryReview | null;
  referral: PatientHistoryReferral | null;
  appointment: PatientHistoryAppointment | null;
  results: Array<{
    imageUrl: string;
    status: "pending" | "dispatched" | "processing" | "completed" | "failed" | null;
    riskScore: number | null;
    predictedLabel: string | null;
    gradcamUrl: string | null;
  }>;
}


export interface QuotaState {
  used: number;
  max: number;
  remaining: number;
  blocked: boolean;
}

export interface PatientHistoryResponse {
  items: PatientHistoryItem[];
  quota: QuotaState;
}

export interface ConfirmReferralResponse {
  deletedCaseId: string;
}

export interface DeleteCaseResponse {
  deletedCaseId: string;
}
