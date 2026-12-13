"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useNoticeStore, type NoticeTone } from "@/src/shared/model/noticeStore";

const toneClass: Record<NoticeTone, string> = {
  info: "border-cyan-200 bg-white text-slate-800",
  success: "border-emerald-200 bg-white text-slate-800",
  warning: "border-amber-200 bg-white text-slate-800",
  error: "border-rose-200 bg-white text-slate-800",
};

const iconClass: Record<NoticeTone, string> = {
  info: "text-cyan-700 bg-cyan-50",
  success: "text-emerald-700 bg-emerald-50",
  warning: "text-amber-700 bg-amber-50",
  error: "text-rose-700 bg-rose-50",
};

const Icon = ({ tone }: { tone: NoticeTone }) => {
  const cls = "h-4 w-4";
  if (tone === "success") return <CheckCircle2 className={cls} />;
  if (tone === "warning") return <TriangleAlert className={cls} />;
  if (tone === "error") return <AlertCircle className={cls} />;
  return <Info className={cls} />;
};

export function NoticeHost() {
  const notices = useNoticeStore((s) => s.notices);
  const dismiss = useNoticeStore((s) => s.dismiss);

  useEffect(() => {
    if (notices.length === 0) return;
    const timers = notices.map((n) => window.setTimeout(() => dismiss(n.id), n.duration));
    return () => timers.forEach(clearTimeout);
  }, [notices, dismiss]);

  if (notices.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(92vw,24rem)] flex-col gap-2"
      aria-live="polite"
      aria-atomic="true"
    >
      {notices.map((n) => (
        <div
          key={n.id}
          role={n.tone === "error" || n.tone === "warning" ? "alert" : "status"}
          className={`pointer-events-auto rounded-2xl border px-3.5 py-3 shadow-lg ${toneClass[n.tone]}`}
        >
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${iconClass[n.tone]}`}>
              <Icon tone={n.tone} />
            </span>
            <p className="flex-1 pt-0.5 text-sm leading-relaxed">{n.message}</p>
            <button
              type="button"
              onClick={() => dismiss(n.id)}
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
