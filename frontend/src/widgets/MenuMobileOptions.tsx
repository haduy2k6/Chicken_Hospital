"use client";

import { useState } from "react";
import { Link } from "@/src/i18n/routing";
import {
  Menu as MenuIcon,
  X,
  ChevronDown,
  Stethoscope,
  Users,
  Calendar,
  Info,
  Activity,
  Heart,
  ShieldAlert,
} from "lucide-react";
import type { MultiOptions, SingleOptions } from "./Menu";

const getSpecialtyIcon = (href: string) => {
  if (href.includes("oncology")) return ShieldAlert;
  if (href.includes("nephrology")) return Activity;
  return Heart;
};

const getSingleIcon = (href: string) => {
  if (href.includes("doctor")) return Users;
  if (href.includes("appointment")) return Calendar;
  return Info;
};

const TOGGLE_CLASS =
  "flex size-9 items-center justify-center rounded-xl border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white " +
  "group-data-[variant=page]/header:border-[#003a78]/30 group-data-[variant=page]/header:bg-[#003a78]/5 group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:hover:bg-[#003a78]/10 group-data-[variant=page]/header:focus-visible:outline-[#003a78]";

const LINK_BASE = "flex items-center rounded-xl font-semibold transition-colors";

const SUB_LINK_CLASS = `${LINK_BASE} gap-2.5 px-3 py-2.5 text-xs text-slate-700 hover:bg-white hover:text-cyan-800`;

const SINGLE_LINK_CLASS = `${LINK_BASE} gap-3 border border-transparent px-3.5 py-3 text-sm text-slate-800 hover:border-slate-200 hover:bg-slate-50 hover:text-cyan-700`;

export function MenuMobileOptions({ multi, single }: { multi: MultiOptions; single: SingleOptions[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [specialtiesOpen, setSpecialtiesOpen] = useState(true);

  const close = () => setIsOpen(false);

  return (
    <nav className="flex items-center md:hidden" aria-label="Mobile" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle navigation menu"
        aria-expanded={isOpen}
        aria-controls="mobile-menu-panel"
        className={TOGGLE_CLASS}
      >
        {isOpen ? <X className="size-5" aria-hidden="true" /> : <MenuIcon className="size-5" aria-hidden="true" />}
      </button>

      {isOpen && (
        <>
          <div
            className="absolute inset-x-0 top-full h-[90dvh] bg-black/40 backdrop-blur-xs animate-fadeIn"
            onClick={close}
            aria-hidden="true"
          />

          <div
            id="mobile-menu-panel"
            className="absolute inset-x-0 top-full flex max-h-[90dvh] flex-col gap-2 overflow-y-auto border-b border-slate-200 bg-white px-4 py-5 shadow-xl animate-slideDown"
          >
            <div className="rounded-2xl border border-cyan-100 bg-cyan-50/40 p-2.5">
              <button
                type="button"
                onClick={() => setSpecialtiesOpen((prev) => !prev)}
                aria-expanded={specialtiesOpen}
                className="flex w-full items-center justify-between rounded-xl p-2 text-sm font-bold text-cyan-950 transition-colors hover:bg-cyan-100/60"
              >
                <span className="flex items-center gap-2.5">
                  <span className="grid size-7 place-items-center rounded-lg bg-cyan-700 text-white shadow-xs">
                    <Stethoscope className="size-4" aria-hidden="true" />
                  </span>
                  {multi.buttonName}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 text-cyan-700 transition-transform duration-200 ${specialtiesOpen ? "rotate-180" : ""}`}
                />
              </button>

              {specialtiesOpen && (
                <div className="mt-2 flex flex-col gap-1 border-t border-cyan-100/70 pb-1 pl-3.5 pr-1 pt-2">
                  {multi.listOptions.map(({ href, buttonChild }) => {
                    const Icon = getSpecialtyIcon(href);
                    return (
                      <Link key={href} href={href} onClick={close} className={SUB_LINK_CLASS}>
                        <Icon className="size-3.5 shrink-0 text-cyan-600" aria-hidden="true" />
                        {buttonChild}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1 pt-1">
              {single.map(({ href, buttonName }) => {
                const Icon = getSingleIcon(href);
                return (
                  <Link key={href} href={href} onClick={close} className={SINGLE_LINK_CLASS}>
                    <Icon className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
                    {buttonName}
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}

export default MenuMobileOptions;