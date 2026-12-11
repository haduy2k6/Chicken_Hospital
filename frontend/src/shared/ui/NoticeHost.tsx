"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { useNoticeStore } from "@/src/shared/model/noticeStore";

const toneClass: Record<string, string> = {
  info: "border-cyan-200 bg-cyan-50 text-cyan-950",
  success: "border-emerald-200 bg-emerald-50 text-emerald-950",
  warning: "border-amber-200 bg-amber-50 text-amber-950",
  error: "border-rose-200 bg-rose-50 text-rose-950",
};

export function NoticeHost() {
  const notices = useNoticeStore((s) => s.notices);
  const dismiss = useNoticeStore((s) => s.dismiss);

  useEffect(() => {
    if (notices.length === 0) return;
    const timers = notices.map((n) => window.setTimeout(() => dismiss(n.id), 5000));
    return () => timers.forEach(clearTimeout);
  }, [notices, dismiss]);

  if (notices.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-[min(92vw,24rem)] flex-col gap-2" aria-live="polite" aria-atomic="true">
      {notices.map((n) => (
        <div key={n.id} role={n.tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm shadow-lg ${toneClass[n.tone] ?? toneClass.info}`}>
          <div className="flex items-start gap-3">
            <p className="flex-1 leading-relaxed">{n.message}</p>
            <button type="button" onClick={() => dismiss(n.id)} className="rounded p-0.5 opacity-70 hover:opacity-100" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
