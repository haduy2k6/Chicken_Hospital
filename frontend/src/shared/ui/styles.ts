export const pageSurface = "min-h-screen bg-slate-50/50";

const contentShell = "mx-auto w-full px-4 py-10 sm:px-6 sm:py-14 lg:px-8";
const contentNarrow = `${contentShell} max-w-2xl`;
export const contentMedium = `${contentShell} max-w-4xl`;
export const contentWide = `${contentShell} max-w-6xl`;
export const contentCentered = `${contentWide} flex justify-center`;
export const contentNarrowCentered = `${contentNarrow} flex justify-center`;

export const container6 = "w-full max-w-6xl";

export const card = "rounded-2xl border border-slate-200/90 bg-white shadow-xs";
export const cardSoft = "rounded-3xl border border-slate-200/80 bg-white shadow-xs";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed";
export const btnPrimary =
  `${btnBase} bg-cyan-700 text-white shadow-xs hover:bg-cyan-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none`;
export const btnSecondary =
  `${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

const alertBase = "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm";
export const alertError = `${alertBase} border-red-200 bg-red-50 text-red-800`;
export const alertWarn = `${alertBase} border-amber-300 bg-amber-50 text-amber-900`;
