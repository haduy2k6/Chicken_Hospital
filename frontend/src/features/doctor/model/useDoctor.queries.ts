"use client";

import { useCallback } from "react";
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { useAccess, useUserId } from "@/src/features/auth/model/useAuthAccess";
import { doctorService } from "@/src/features/doctor/api/doctor.service";
import type {
  DoctorCaseDetail,
  DoctorQueueResponse,
  ReviewCaseRequest,
  ReviewCaseResult,
} from "@/src/features/doctor/types";
import { useDoctorStore } from "@/src/features/doctor/model/doctor.store";
import { toFollowUpIso } from "./followUpSlots";

const CASE_DETAIL_STALE_MS = 60_000;
const CASE_DETAIL_GC_MS = 2 * 60_000;
const QUEUE_STALE_MS = 30_000;

type UserId = Parameters<typeof queryKeys.doctor.caseDetail>[0];

// Cấu hình dùng chung cho useQuery và prefetch, để hai nơi không bao giờ lệch nhau.
const caseDetailOptions = (userId: UserId, caseId: string) =>
  queryOptions<DoctorCaseDetail, Error>({
    queryKey: queryKeys.doctor.caseDetail(userId, caseId),
    queryFn: ({ signal }) => doctorService.getCaseDetail(caseId, signal),
    staleTime: CASE_DETAIL_STALE_MS,
    gcTime: CASE_DETAIL_GC_MS,
  });

export function useDoctorQueueQuery() {
  const { userId, enabled } = useAccess("doctor");
  const { status, specialty } = useDoctorStore(
    useShallow((s) => ({ status: s.filterStatus, specialty: s.filterSpecialty })),
  );

  return useQuery<DoctorQueueResponse, Error>({
    queryKey: queryKeys.doctor.queue(userId, { status, specialty }),
    queryFn: ({ signal }) => doctorService.getPatientQueue({ status, specialty }, signal),
    enabled,
    staleTime: QUEUE_STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useDoctorCaseDetailQuery(caseId: string | null) {
  const { userId, enabled } = useAccess("doctor");
  return useQuery({
    ...caseDetailOptions(userId, caseId ?? ""),
    enabled: enabled && !!caseId,
  });
}

export function usePrefetchDoctorCase() {
  const queryClient = useQueryClient();
  const { userId, enabled } = useAccess("doctor");

  return useCallback(
    (caseId: string) => {
      if (!enabled || !caseId) return;
      void queryClient.prefetchQuery(caseDetailOptions(userId, caseId));
    },
    [queryClient, userId, enabled],
  );
}

export interface ReviewCasePayload {
  caseId: string;
  status: "reviewed" | "escalated";
  notes: string;
  expectedVersion: number;
  assessmentData?: Record<string, unknown>;
  assessmentFormVersion?: number;
  followUpDate?: string;
  referral?: { toDoctorId?: string; toSpecialtyId?: string };
}

type ReviewTranslate = (key: string, values?: Record<string, string | number>) => string;

function requireFollowUpIso(value: string, t?: ReviewTranslate): string {
  const iso = toFollowUpIso(value);
  if (!iso) throw new Error(t ? t("invalidDate") : "Ngày hẹn không hợp lệ");
  return iso;
}

const getHttpStatus = (err: unknown) => (err as { response?: { status?: number } } | null)?.response?.status;

export function useReviewCaseMutation(t?: ReviewTranslate) {
  const queryClient = useQueryClient();
  const userId = useUserId("doctor");

  const invalidateCase = (caseId: string) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.doctor.queueRoot(userId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.doctor.caseDetail(userId, caseId) });
  };

  return useMutation<ReviewCaseResult, Error, ReviewCasePayload>({
    mutationFn: (p) => {
      if (p.status === "escalated" && !p.referral?.toDoctorId && !p.referral?.toSpecialtyId) {
        throw new Error(t ? t("referralRequired") : "Cần chọn bác sĩ hoặc khoa nhận khi chuyển tuyến");
      }
      const body: ReviewCaseRequest = {
        status: p.status,
        notes: p.notes.trim(),
        expectedVersion: p.expectedVersion,
        ...(p.assessmentData ? { assessmentData: p.assessmentData } : {}),
        ...(p.status === "reviewed" && p.followUpDate ? { followUpAt: requireFollowUpIso(p.followUpDate, t) } : {}),
        ...(p.status === "escalated" && p.referral ? { referral: p.referral } : {}),
      };
      return doctorService.reviewPatientCase(p.caseId, body);
    },
    onSuccess: (_, v) => {
      invalidateCase(v.caseId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.doctor.appointments(userId) });
    },
    onError: (err, v) => {
      if (getHttpStatus(err) === 409) invalidateCase(v.caseId);
    },
  });
}