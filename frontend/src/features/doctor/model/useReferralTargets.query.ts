"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { useAccess } from "@/src/features/auth/model/useAuthAccess";
import { doctorService, type ReferralTarget } from "@/src/features/doctor/api/doctor.service";

export type { ReferralTarget };

export function useReferralTargetsQuery(enabled: boolean) {
  const { userId, enabled: canFetch } = useAccess("doctor");

  return useQuery<ReferralTarget[], Error>({
    queryKey: queryKeys.doctor.referralTargets(userId),
    queryFn: ({ signal }) => doctorService.getReferralTargets(signal),
    enabled: enabled && canFetch,
    staleTime: 10 * 60 * 1000,
  });
}
