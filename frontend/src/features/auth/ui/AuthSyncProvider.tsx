"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUiStore } from "@/src/shared/model/uiStore";
import { syncAuthStore, useAuthStore } from "@/src/features/auth/model/auth.store";
import { syncBus } from "@/src/shared/storage/broadcastChannel";
import { http } from "@/src/shared/api/httpClient";
import { warmUpBackend } from "@/src/features/auth/api/warmup";
import { useSessionQuery } from "@/src/features/auth/model/useSession.query";
import { clearSession } from "@/src/features/auth/model/clearSession";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { authService } from "@/src/features/auth/api/auth.service";
import { notify } from "@/src/shared/model/noticeStore";

const AUTH_PARAMS = ["auth", "error", "login_error", "error_description", "message"] as const;
const cleanAuthParams = (url: URL) => {
  AUTH_PARAMS.forEach((k) => url.searchParams.delete(k));
  return url.pathname + url.search + url.hash;
};

export function AuthSyncProvider({ children, currentLocale }: { children: React.ReactNode; currentLocale?: string }) {
  const qc = useQueryClient();
  const { data: session, isPending, isError } = useSessionQuery();

  useEffect(() => {
    if (currentLocale) useUiStore.getState().syncFromLocale(currentLocale);
  }, [currentLocale]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ tone?: "info" | "success" | "warning" | "error"; message?: string }>).detail;
      if (detail?.message) notify(detail.tone ?? "info", detail.message);
    };
    window.addEventListener("app:notice", handler as EventListener);
    return () => window.removeEventListener("app:notice", handler as EventListener);
  }, []);

  // Handle OAuth callback / required-auth redirect once.
  useEffect(() => {
    const url = new URL(window.location.href);
    const auth = url.searchParams.get("auth");
    const loginError =
      url.searchParams.get("login_error") ||
      url.searchParams.get("error") ||
      (auth && auth !== "success" && auth !== "required" ? auth : null);
    if (auth !== "success" && auth !== "required" && !loginError) return;

    window.history.replaceState(window.history.state, "", cleanAuthParams(url));
    const pending = authService.consumeLoginPending();

    if (auth === "required") {
      notify("warning", authService.messageForReason("login_required"));
      return;
    }
    if (auth === "success") {
      void qc.invalidateQueries({ queryKey: queryKeys.auth.session() });
      syncBus.broadcast({ type: "AUTH_LOGIN" });
      warmUpBackend();
      if (pending?.returnTo && pending.returnTo !== window.location.pathname + window.location.search) {
        window.location.replace(pending.returnTo);
      }
      return;
    }

    const returnedFromProvider = document.referrer.includes("accounts.google.");
    const reason = loginError ?? (returnedFromProvider || pending ? "cancelled" : null);
    if (reason) notify(loginError ? "error" : "warning", authService.messageForReason(reason));
  }, [qc]);

  // If user came back from Google without callback params, resolve pending marker when auth state is known.
  useEffect(() => {
    const resolvePending = () => {
      const pending = authService.getLoginPending();
      if (!pending) return;
      const { user, authReady } = useAuthStore.getState();
      if (user) {
        authService.clearLoginPending();
        return;
      }
      if (!authReady) return;
      authService.consumeLoginPending();
      notify("warning", authService.messageForReason("cancelled"));
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") resolvePending();
    };
    resolvePending();
    const unsub = useAuthStore.subscribe(resolvePending);
    window.addEventListener("pageshow", resolvePending);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsub();
      window.removeEventListener("pageshow", resolvePending);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    http.setUnauthorizedHandler(async () => {
      const hadUser = Boolean(useAuthStore.getState().user);
      if (hadUser) await clearSession({ qc, broadcast: true });
      notify("warning", authService.messageForReason(hadUser ? "session_expired" : "unauthenticated"));
    });
    return () => http.setUnauthorizedHandler(null);
  }, [qc]);

  useEffect(
    () =>
      syncBus.subscribe((event) => {
        switch (event.type) {
          case "AUTH_LOGOUT":
            void clearSession({ qc, broadcast: false });
            break;
          case "AUTH_LOGIN":
            void qc.invalidateQueries({ queryKey: queryKeys.auth.session() });
            break;
          case "AUTH_TOKEN_REFRESHED":
            if (!qc.getQueryData(queryKeys.auth.session())) void qc.invalidateQueries({ queryKey: queryKeys.auth.session() });
            break;
          case "PATIENT_SUBMITTED": {
            const userId = useAuthStore.getState().user?.userId;
            if (userId) void qc.invalidateQueries({ queryKey: queryKeys.patient.history(userId) });
            break;
          }
        }
      }),
    [qc],
  );

  useEffect(() => {
    const hadUser = Boolean(useAuthStore.getState().user);
    const ready = !isPending || isError;
    syncAuthStore(session ?? null, ready);
    if (ready && hadUser && session === null) void clearSession({ qc, broadcast: true });
  }, [session, isPending, isError, qc]);

  return <>{children}</>;
}


export default AuthSyncProvider;
