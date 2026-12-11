import { API_ROUTES } from "@/src/shared/config/routes.config";
import { http } from "@/src/shared/api/httpClient";
import type {
  DoctorCaseDetail,
  DoctorQueueParams,
  DoctorQueueResponse,
  ReviewCaseRequest,
  ReviewCaseResult,
} from "../types";

export interface ReferralTarget {
  kind: "doctor" | "specialty";
  id: string;
  label: string;
}

export const doctorService = {
  getPatientQueue(params: DoctorQueueParams, signal?: AbortSignal): Promise<DoctorQueueResponse> {
    return http.get<DoctorQueueResponse>(API_ROUTES.DOCTOR.QUEUE, {
      params: {
        ...(params.status !== "all" ? { status: params.status } : {}),
        ...(params.specialty !== "all" ? { specialty: params.specialty } : {}),
      },
      signal,
    });
  },

  getCaseDetail(caseId: string, signal?: AbortSignal): Promise<DoctorCaseDetail> {
    return http.get<DoctorCaseDetail>(API_ROUTES.DOCTOR.CASE_DETAIL(caseId), { signal });
  },

  getReferralTargets(signal?: AbortSignal): Promise<ReferralTarget[]> {
    return http.get<ReferralTarget[]>(API_ROUTES.DOCTOR.REFERRAL_TARGETS, { signal });
  },

  reviewPatientCase(caseId: string, body: ReviewCaseRequest): Promise<ReviewCaseResult> {
    return http.post<ReviewCaseResult>(API_ROUTES.DOCTOR.REVIEW_CASE(caseId), body);
  },
};
