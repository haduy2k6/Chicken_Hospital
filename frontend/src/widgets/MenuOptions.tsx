"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import type { MenuOption, MultiOptions, SingleOptions } from "./Menu";

const itemClass =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-white/95 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white lg:px-4 " +
  "group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:hover:bg-sky-50 group-data-[variant=page]/header:hover:text-[#003a78] group-data-[variant=page]/header:focus-visible:outline-[#003a78]";

const dropdownLinkClass =
  "block rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 outline-hidden transition-colors [&:is(:hover,:focus-visible)]:bg-sky-50 [&:is(:hover,:focus-visible)]:text-sky-800";

export function MenuOptions({ data }: { data: MenuOption[] }) {
  return (
    <nav className="hidden items-center gap-0.5 md:flex lg:gap-2" aria-label="Primary">
      {data.map((item) =>
        "listOptions" in item ? <Group key={item.buttonName} {...item} /> : <Item key={item.href} {...item} />,
      )}
    </nav>
  );
}

function Item({ buttonName, href }: SingleOptions) {
  return (
    <Link href={href} className={itemClass}>
      {buttonName}
    </Link>
  );
}

function Group({ buttonName, listOptions }: MultiOptions) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(true)} className={itemClass}>
        {buttonName}
        <ChevronDown
          className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 min-w-52 pt-2">
          <ul className="rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl">
            {listOptions.map(({ href, buttonChild }) => (
              <li key={href}>
                <Link href={href} onClick={() => setOpen(false)} className={dropdownLinkClass}>
                  {buttonChild}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}