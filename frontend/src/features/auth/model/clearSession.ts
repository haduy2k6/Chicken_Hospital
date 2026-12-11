import type { QueryClient } from "@tanstack/react-query";
import { getQueryClient } from "@/src/shared/query/queryClient";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { setAccessToken } from "@/src/shared/api/httpClient";
import { syncBus } from "@/src/shared/storage/broadcastChannel";
import { appDb } from "@/src/shared/storage/indexedDb";
import { syncAuthStore } from "@/src/features/auth/model/auth.store";
import { usePatientStore } from "@/src/features/patient/model/patient.store";
import { useDoctorStore } from "@/src/features/doctor/model/doctor.store";

interface ClearSessionOptions {
  qc?: QueryClient;
  /** Báo cho các tab khác cùng đăng xuất. Mặc định true. */
  broadcast?: boolean;
}

let running: Promise<void> | null = null;

export function clearSession(opts: ClearSessionOptions = {}): Promise<void> {
  return (running ??= run(opts).finally(() => {
    running = null;
  }));
}

async function run({ qc = getQueryClient(), broadcast = true }: ClearSessionOptions): Promise<void> {
  setAccessToken(null);
  syncAuthStore(null, true);
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
  qc.setQueryData(queryKeys.auth.session(), null);
  usePatientStore.getState().clearUserSession();
  if (broadcast) syncBus.broadcast({ type: "AUTH_LOGOUT" });
  try {
    await useDoctorStore.getState().clearDoctorSession();
    await appDb.clearAll();
  } catch (err) {
    console.error("[clearSession] Không dọn được dữ liệu cục bộ", err);
  }
}
