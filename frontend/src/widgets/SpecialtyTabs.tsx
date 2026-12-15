"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { contentMedium } from "@/src/shared/ui/styles";

export interface SpecialtyTab {
  id: string;
  label: string;
  content: ReactNode;
}

interface SpecialtyTabsProps {
  tabs: SpecialtyTab[];
  ariaLabel: string;
}

export default function SpecialtyTabs({ tabs, ariaLabel }: SpecialtyTabsProps) {
  const baseId = useId();
  const [active, setActive] = useState(tabs[0].id);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = tabs.findIndex((t) => t.id === active);
    let next = current;

    if (e.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;

    e.preventDefault();
    setActive(tabs[next].id);
    tabRefs.current[tabs[next].id]?.focus();
  };

  return (
    <div className="w-full bg-white text-brand">
      <div className=" top-[10dvh] z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div
          role="tablist"
          aria-label={ariaLabel}
          onKeyDown={onKeyDown}
          className="mx-auto flex max-w-7xl overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(({ id, label }) => {
            const selected = id === active;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${id}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(id)}
                className={`min-w-max flex-1 whitespace-nowrap border-b-2 px-5 py-5 text-sm font-semibold transition-colors hover:bg-sky-50/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:text-base ${
                  selected ? "border-sky-600" : "border-transparent"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Nội dung: panel không hiện vẫn được giữ trong DOM để UploadStep không mất dữ liệu khi đổi tab */}
      <div className={contentMedium}>
        {tabs.map(({ id, content }) => (
          <div
            key={id}
            role="tabpanel"
            id={`${baseId}-panel-${id}`}
            aria-labelledby={`${baseId}-tab-${id}`}
            hidden={id !== active}
            tabIndex={0}
            className="focus-visible:outline-none"
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}