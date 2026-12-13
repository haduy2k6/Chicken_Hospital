"use client";

import { useEffect } from "react";
import { useRouter } from "@/src/i18n/routing";
import { APP_ROUTES, homeFor } from "@/src/shared/config/routes.config";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import type { Role } from "@/src/shared/api/httpClient";

export function RoleGate({
  role,
  allowGuest = false,
  allowDoctor = false,
  children,
}: {
  role: Role;
  allowGuest?: boolean;
  /** Bác sĩ được xem mọi trang; chỉ không gửi chẩn đoán như bệnh nhân (chặn ở form + API). */
  allowDoctor?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.authReady);

  const allowed = user ? user.role === role || (allowDoctor && user.role === "doctor") : allowGuest;

  useEffect(() => {
    if (!ready || allowed) return;
    if (!user) {
      router.replace(APP_ROUTES.HOME);
    } else {
      router.replace(homeFor(user.role));
    }
  }, [ready, allowed, user, router]);

  if (!ready) {
    return <div className="min-h-[40vh] flex items-center justify-center text-sm text-stone-500">Loading...</div>;
  }
  if (!allowed) return null;
  return <>{children}</>;
}

export default RoleGate;
