"use client";

import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import type { Role } from "@/src/shared/api/httpClient";

export function useUserId(role?: Role): string {
  return useAuthStore((s) => {
    const u = s.authReady ? s.user : null;
    return u && (!role || u.role === role) ? u.userId : "";
  });
}

export function useAccess(role?: Role) {
  return useAuthStore(
    useShallow((s) => {
      const u = s.authReady ? s.user : null;
      const userId = u && (!role || u.role === role) ? u.userId : "";
      return { userId, enabled: userId !== "" };
    }),
  );
}
