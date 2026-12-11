"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { http, type Session } from "@/src/shared/api/httpClient";
import { authService } from "@/src/features/auth/api/auth.service";

const SESSION_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export function useSessionQuery() {
  return useQuery<Session | null>({
    queryKey: queryKeys.auth.session(),
    queryFn: () => http.refreshSession().catch(() => null),
    staleTime: SESSION_REFRESH_INTERVAL_MS,
    gcTime: SESSION_REFRESH_INTERVAL_MS,
    refetchInterval: (q) => (q.state.data ? SESSION_REFRESH_INTERVAL_MS : false),
    refetchOnWindowFocus: (q) => q.state.data === null,
    retry: false,
  });
}

export const useCurrentUser = useSessionQuery;

export function useLogoutMutation() {
  return useMutation({ mutationFn: () => authService.logout() });
}

export { clearSession } from "./clearSession";
