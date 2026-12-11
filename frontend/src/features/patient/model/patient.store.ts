import { create } from "zustand";
import { appDb } from "@/src/shared/storage/indexedDb";
import { syncBus } from "@/src/shared/storage/broadcastChannel";
import { useAuthStore } from "@/src/features/auth/model/auth.store";

export enum Status { empty = 0, fill = 1, post = 2 }
type T = (key: string, values?: Record<string, string | number>) => string;

export interface PatientUIState {
  files: File[];
  currentUserId: string | null;
  status: Status;
  isLoaded: boolean;
  isDragging: boolean;
  submissionSuccessMsg: string | null;
  error: string | null;
  addFiles: (newFiles: FileList | File[], t?: T) => void;
  removeFile: (index: number, t?: T) => void;
  clearFiles: () => void;
  setDragging: (dragging: boolean) => void;
  setError: (error: string | null) => void;
  loadFilesFromDb: (userId?: string) => Promise<void>;
  clearUserSession: () => void;
  goToForm: () => boolean;
  backToUpload: () => void;
  setSubmissionSuccess: (msg: string | null) => void;
}

const MAX_FILES = 1;
const ONLY_ONE = "Only the first image was kept.";
const SAVE_FAIL = "Could not save the image locally. You can still submit now, but it may be lost after reload.";

const activeUserId = () => useAuthStore.getState().user?.userId || "guest";
const nextStatus = (files: File[], cur: Status) => (files.length === 0 ? Status.empty : cur === Status.empty ? Status.fill : cur);

let loadSeq = 0;

export const usePatientStore = create<PatientUIState>((set, get) => {
  const persist = (userId: string, files: File[], t?: T) => {
    void appDb.savePatientFiles(userId, files).then((ok) => {
      if (!ok && get().currentUserId === userId) set({ error: t ? t("saveFailed") : SAVE_FAIL });
    });
  };

  const touch = (files: File[], extra: Partial<PatientUIState> = {}, t?: T) => {
    const userId = activeUserId();
    set((s) => ({ files, currentUserId: userId, status: nextStatus(files, s.status), isLoaded: true, ...extra }));
    persist(userId, files, t);
    syncBus.broadcast({ type: "PATIENT_FILES_UPDATED", payload: { userId, count: files.length } });
  };

  if (typeof window !== "undefined") {
    syncBus.subscribe((event) => {
      if (event.type === "PATIENT_SUBMITTED") {
        loadSeq++;
        set({ files: [], status: Status.empty, submissionSuccessMsg: event.payload.message, isLoaded: true });
        return;
      }
      if (event.type === "PATIENT_FILES_UPDATED") {
        const { userId } = event.payload;
        const s = get();
        if (userId !== activeUserId() || !s.isLoaded || s.submissionSuccessMsg) return;
        const seq = ++loadSeq;
        void appDb.loadPatientFiles(userId).then((raw) => {
          if (seq !== loadSeq) return;
          const files = raw.slice(0, MAX_FILES);
          set((cur) => ({ files, currentUserId: userId, status: nextStatus(files, cur.status) }));
        });
      }
    });
  }

  return {
    files: [],
    currentUserId: null,
    status: Status.empty,
    isLoaded: false,
    isDragging: false,
    submissionSuccessMsg: null,
    error: null,

    setDragging: (isDragging) => set({ isDragging }),
    setError: (error) => set({ error }),

    loadFilesFromDb: async (targetUserId) => {
      const userId = targetUserId || activeUserId();
      const s = get();
      if ((s.isLoaded && s.currentUserId === userId) || s.submissionSuccessMsg) return;
      const seq = ++loadSeq;
      const stored = await appDb.claimGuestFiles(userId);
      if (seq !== loadSeq) return;
      const cur = get();
      const files = (cur.currentUserId === userId && cur.files.length ? cur.files : stored).slice(0, MAX_FILES);
      set({ files, currentUserId: userId, status: files.length ? nextStatus(files, cur.status) : Status.empty, isLoaded: true });
    },

    addFiles: (newFiles, t) => {
      const incoming = Array.from(newFiles);
      if (!incoming.length) return;
      touch(incoming.slice(0, MAX_FILES), { submissionSuccessMsg: null, error: incoming.length > MAX_FILES ? (t ? t("onlyOneImage") : ONLY_ONE) : null }, t);
    },

    removeFile: (index, t) => touch(get().files.filter((_, i) => i !== index), {}, t),

    clearFiles: () => {
      const userId = activeUserId();
      set({ files: [], status: Status.empty, isLoaded: true });
      void appDb.clearPatientFiles(userId);
      syncBus.broadcast({ type: "PATIENT_FILES_UPDATED", payload: { userId, count: 0 } });
    },

    clearUserSession: () => {
      loadSeq++;
      set({ files: [], currentUserId: null, status: Status.empty, isLoaded: false, submissionSuccessMsg: null, error: null });
      void appDb.clearAllPatientFiles();
    },

    setSubmissionSuccess: (msg) => {
      const userId = activeUserId();
      loadSeq++;
      set({ files: [], status: Status.empty, submissionSuccessMsg: msg, error: null, isLoaded: true });
      void appDb.clearPatientFiles(userId);
    },

    goToForm: () => {
      if (!useAuthStore.getState().user) return false;
      set((s) => (s.files.length ? { status: Status.post } : s));
      return true;
    },

    backToUpload: () => set((s) => ({ status: nextStatus(s.files, Status.fill) })),
  };
});
