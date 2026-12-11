import { create } from "zustand";
import { appDb } from "@/src/shared/storage/indexedDb";
import type { ReviewDraft, SpecialtyFilter, StatusFilter } from "@/src/features/doctor/types";
import { useAuthStore } from "@/src/features/auth/model/auth.store";

export type { ReviewDraft, StatusFilter };

export interface DoctorUIState {
  filterSpecialty: SpecialtyFilter;
  filterStatus: StatusFilter;
  selectedCaseId: string | null;
  reviewDraft: ReviewDraft;
  setFilterSpecialty: (filter: SpecialtyFilter) => void;
  setFilterStatus: (filter: StatusFilter) => void;
  selectCaseId: (caseId: string | null) => Promise<void>;
  updateDraft: (draft: Partial<ReviewDraft>) => void;
  clearDraft: (caseId?: string) => Promise<void>;
  clearDoctorSession: (doctorId?: string) => Promise<void>;
}
const SAVE_DEBOUNCE_MS = 500;
const SAVE_MAX_WAIT_MS = 5000;

type PendingSave = { doctorId: string; caseId: string; draft: ReviewDraft };

let pendingSave: PendingSave | null = null;
let pendingSince = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let dbQueue: Promise<void> = Promise.resolve();

const getDoctorId = () => useAuthStore.getState().user?.userId ?? null;
const createEmptyDraft = (): ReviewDraft => ({ notes: "", status: "reviewed", followUpDate: "" });

function normalizeDraft(saved: ReviewDraft): ReviewDraft {
  const status = saved.status === "escalated" ? "escalated" : "reviewed";
  return {
    notes: typeof saved.notes === "string" ? saved.notes : "",
    status,
    followUpDate: status === "reviewed" && typeof saved.followUpDate === "string" ? saved.followUpDate : "",
    assessmentData: saved.assessmentData,
    assessmentFormVersion: saved.assessmentFormVersion,
    referral: status === "escalated" ? saved.referral : undefined,
  };
}

function isSameDraft(a: ReviewDraft, b: ReviewDraft): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof ReviewDraft>;
  for (const k of keys) if (a[k] !== b[k]) return false;
  return true;
}

function clearSaveTimer(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
}

function enqueueDb(label: string, task: () => Promise<unknown>): Promise<void> {
  dbQueue = dbQueue.then(async () => {
    try {
      await task();
    } catch (err) {
      console.error(`[doctorStore] ${label} thất bại`, err);
    }
  });
  return dbQueue;
}

function cancelPendingSave(caseId?: string): void {
  if (!pendingSave || (caseId && pendingSave.caseId !== caseId)) return;
  pendingSave = null;
  clearSaveTimer();
}

function flushPendingSave(): Promise<void> {
  clearSaveTimer();
  const job = pendingSave;
  pendingSave = null;
  return job ? enqueueDb("Lưu nháp", () => appDb.saveDoctorDraft(job.doctorId, job.caseId, job.draft)) : dbQueue;
}

function scheduleSave(job: PendingSave): void {
  if (pendingSave && pendingSave.caseId !== job.caseId) void flushPendingSave();

  const now = Date.now();
  if (!pendingSave) pendingSince = now;
  pendingSave = job;

  clearSaveTimer();
  const wait = Math.min(SAVE_DEBOUNCE_MS, Math.max(0, pendingSince + SAVE_MAX_WAIT_MS - now));
  saveTimer = setTimeout(() => {
    void flushPendingSave();
  }, wait);
}
type FlushHost = typeof globalThis & { __doctorStoreFlush?: () => void; __doctorStoreBound?: boolean };
if (typeof document !== "undefined" && typeof window !== "undefined") {
  const host = globalThis as FlushHost;
  host.__doctorStoreFlush = () => {
    void flushPendingSave();
  };
  if (!host.__doctorStoreBound) {
    host.__doctorStoreBound = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") host.__doctorStoreFlush?.();
    });
    window.addEventListener("pagehide", () => host.__doctorStoreFlush?.());
  }
}

export const useDoctorStore = create<DoctorUIState>((set, get) => ({
  filterSpecialty: "all",
  filterStatus: "all",
  selectedCaseId: null,
  reviewDraft: createEmptyDraft(),

  setFilterSpecialty: (filterSpecialty) => set({ filterSpecialty }),
  setFilterStatus: (filterStatus) => set({ filterStatus }),

  selectCaseId: async (caseId) => {
    if (caseId === get().selectedCaseId) return;
    const flushed = flushPendingSave();
    const empty = createEmptyDraft();
    set({ selectedCaseId: caseId, reviewDraft: empty });
    if (!caseId) return;

    const doctorId = getDoctorId();
    if (!doctorId) return;
    await flushed;
    try {
      const saved = await appDb.loadDoctorDraft(doctorId, caseId);
      if (saved && get().selectedCaseId === caseId && get().reviewDraft === empty) {
        set({ reviewDraft: normalizeDraft(saved) });
      }
    } catch (err) {
      console.error("[doctorStore] Nạp nháp thất bại", err);
    }
  },

  updateDraft: (draft) => {
    const { selectedCaseId, reviewDraft } = get();
    if (!selectedCaseId) return;

    const updated: ReviewDraft = {
      ...reviewDraft,
      ...draft,
      ...(draft.status === "escalated" ? { followUpDate: "" } : {}),
      ...(draft.status === "reviewed" ? { referral: undefined } : {}),
    };
    if (isSameDraft(updated, reviewDraft)) return;

    set({ reviewDraft: updated });
    const doctorId = getDoctorId();
    if (doctorId) scheduleSave({ doctorId, caseId: selectedCaseId, draft: updated });
  },

  clearDraft: async (caseId) => {
    const id = caseId ?? get().selectedCaseId;
    if (id) {
      cancelPendingSave(id);
      const doctorId = getDoctorId();
      if (doctorId) await enqueueDb("Xóa nháp", () => appDb.clearDoctorDraft(doctorId, id));
    }
    if (!id || id === get().selectedCaseId) set({ reviewDraft: createEmptyDraft() });
  },

  clearDoctorSession: async (doctorId) => {
    cancelPendingSave();
    set({ filterSpecialty: "all", filterStatus: "all", selectedCaseId: null, reviewDraft: createEmptyDraft() });
    const id = doctorId ?? getDoctorId();
    await enqueueDb("Xóa nháp phiên", () => (id ? appDb.clearDoctorDraftsOf(id) : appDb.clearAllDoctorDrafts()));
  },
}));