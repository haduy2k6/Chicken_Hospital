/**
 * Các lớp Tailwind dùng chung cho header.
 * Tách khỏi component để tránh lặp chuỗi selector `group-data-[variant=page]`
 * ở menu desktop, menu mobile, đổi ngôn ngữ và khối tài khoản.
 */
export const headerPageNav =
  "group-data-[variant=page]/header:text-brand group-data-[variant=page]/header:hover:bg-sky-50 group-data-[variant=page]/header:hover:text-brand group-data-[variant=page]/header:focus-visible:outline-brand";

export const headerPageControl =
  "group-data-[variant=page]/header:border-brand/30 group-data-[variant=page]/header:text-brand group-data-[variant=page]/header:hover:bg-sky-50";

export const headerPageMobile =
  "group-data-[variant=page]/header:border-brand/30 group-data-[variant=page]/header:bg-brand/5 group-data-[variant=page]/header:text-brand group-data-[variant=page]/header:hover:bg-brand/10 group-data-[variant=page]/header:focus-visible:outline-brand";

export const headerPageAuth =
  "group-data-[variant=page]/header:text-brand group-data-[variant=page]/header:focus-visible:outline-brand";

export const headerPageAvatar =
  "group-data-[variant=page]/header:ring-brand/30 group-data-[variant=page]/header:bg-brand/10 group-data-[variant=page]/header:text-brand";

/** Khung menu thả xuống dùng chung cho đổi ngôn ngữ và tài khoản. */
export const headerMenu =
  "absolute top-[calc(100%+0.5rem)] z-50 min-w-40 rounded-2xl border border-slate-200/80 bg-white p-1.5 text-slate-700 shadow-xl";

/** Một mục trong menu thả xuống của header. */
export const headerMenuItem =
  "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-800 focus-visible:bg-sky-50 focus-visible:text-sky-800 focus-visible:outline-none";
