"use client";

import { queryKeys } from "@/src/shared/query/queryKeys";

export {
  usePatientHistoryQuery,
  usePatientHistory,
  usePatientQuota,
  useSubmitPatientMutation,
  useSubmitPatientData,
  useConfirmReferralMutation,
  useDeleteCaseMutation,
} from "@/src/features/patient/model/usePatient.queries";

export { queryKeys } from "@/src/shared/query/queryKeys";

export const PATIENT_HISTORY_QUERY_KEY = queryKeys.patient.history();