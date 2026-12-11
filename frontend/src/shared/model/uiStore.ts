import { create } from "zustand";

export type Language = "en" | "vi";

export interface UiState {
  language: Language;

  setLanguage: (lang?: Language) => void;
  syncFromLocale: (locale: string) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  language: "vi",

  setLanguage: (lang) => set({ language: lang ?? (get().language === "en" ? "vi" : "en") }),
  syncFromLocale: (locale) => set({ language: locale === "en" ? "en" : "vi" }),
}));