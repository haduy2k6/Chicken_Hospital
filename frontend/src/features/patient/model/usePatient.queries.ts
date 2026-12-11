"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { useAccess, useUserId } from "@/src/features/auth/model/useAuthAccess";
import { patientService } from "@/src/features/patient/api/patient.service";
import type {
  ConfirmReferralResponse,
  DeleteCaseResponse,
  PatientHistoryResponse,
  PatientSubmissionPayload,
  PatientSubmissionResponse,
  QuotaState,
} from "@/src/features/patient/types";
import { syncBus } from "@/src/shared/storage/broadcastChannel";

const PENDING = new Set(["processing", "pending", "dispatched"]);
const NO_QUOTA: QuotaState = { used: 0, max: 0, remaining: 0, blocked: false };
type T = (key: string, values?: Record<string, string | number>) => string;

export function usePatientHistoryQuery() {
  const { userId, enabled } = useAccess();
  return useQuery<PatientHistoryResponse, Error>({
    queryKey: queryKeys.patient.history(userId),
    queryFn: ({ signal }) => patientService.getHistory(signal),
    enabled,
    staleTime: 30_000,
    refetchInterval: (q) => q.state.data?.items.some((i) => i.results.some((r) => r.status != null && PENDING.has(r.status))) ? 5_000 : false,
  });
}

export const usePatientHistory = usePatientHistoryQuery;

export function usePatientQuota() {
  const { data, isLoading } = usePatientHistoryQuery();
  return useMemo(() => ({ ...(data?.quota ?? NO_QUOTA), isLoading, known: data !== undefined }), [data, isLoading]);
}

export function useSubmitPatientMutation(t?: T) {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation<PatientSubmissionResponse, Error, PatientSubmissionPayload>({
    mutationFn: (payload) => patientService.submitScreeningData(payload),
    onSuccess: (res) => {
      if (userId) void qc.invalidateQueries({ queryKey: queryKeys.patient.root(userId) });
      syncBus.broadcast({ type: "PATIENT_SUBMITTED", payload: { message: res.message || (t ? t("submission.success") : "Screening submitted successfully.") } });
    },
  });
}

export const useSubmitPatientData = useSubmitPatientMutation;

type HistoryCtx = { previous?: PatientHistoryResponse; key: QueryKey };

async function optimistic(qc: ReturnType<typeof useQueryClient>, userId: string, update: (old: PatientHistoryResponse) => PatientHistoryResponse): Promise<HistoryCtx> {
  const key = queryKeys.patient.history(userId);
  await qc.cancelQueries({ queryKey: key });
  const previous = qc.getQueryData<PatientHistoryResponse>(key);
  qc.setQueryData<PatientHistoryResponse>(key, (old) => (old ? update(old) : old));
  return { previous, key };
}

export function useConfirmReferralMutation() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation<ConfirmReferralResponse, Error, string, HistoryCtx>({
    mutationFn: (caseId) => patientService.confirmReferral(caseId),
    onMutate: (caseId) => optimistic(qc, userId, (old) => ({ ...old, items: old.items.filter((i) => i.id !== caseId) })),
    onError: (_e, _id, ctx) => { if (ctx?.previous) qc.setQueryData(ctx.key, ctx.previous); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.patient.history(userId) }),
  });
}

export function useDeleteCaseMutation() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation<DeleteCaseResponse, Error, { caseId: string; confirmName?: string }, HistoryCtx>({
    mutationFn: ({ caseId, confirmName }) => patientService.deleteCase(caseId, confirmName),
    onMutate: ({ caseId }) => optimistic(qc, userId, (old) => ({
      ...old,
      items: old.items.filter((i) => i.id !== caseId),
      quota: { ...old.quota, used: Math.max(0, old.quota.used - 1), remaining: Math.min(old.quota.max, old.quota.remaining + 1), blocked: false },
    })),
    onError: (_e, _v, ctx) => { if (ctx?.previous) qc.setQueryData(ctx.key, ctx.previous); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.patient.root(userId) }),
  });
}
