import { create } from "zustand";

export type NoticeTone = "info" | "success" | "warning" | "error";

export interface Notice {
  id: string;
  tone: NoticeTone;
  message: string;
}

interface NoticeState {
  notices: Notice[];
  push: (notice: Omit<Notice, "id">) => void;
  dismiss: (id: string) => void;
}

const nextId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const useNoticeStore = create<NoticeState>((set) => ({
  notices: [],
  push: (notice) =>
    set((s) => {
      const last = s.notices[s.notices.length - 1];
      if (last && last.tone === notice.tone && last.message === notice.message) return s;
      return { notices: [...s.notices.slice(-2), { ...notice, id: nextId() }] };
    }),
  dismiss: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
}));

export const notify = (tone: NoticeTone, message: string): void => {
  useNoticeStore.getState().push({ tone, message });
};
