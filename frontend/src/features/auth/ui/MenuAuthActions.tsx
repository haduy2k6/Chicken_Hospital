"use client";

import type { ComponentType, ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { LogOut, UserRound } from "lucide-react";
import { Button as HButton, Dropdown, Label as HLabel } from "@heroui/react";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { authService } from "@/src/features/auth/api/auth.service";

type AnyProps = { children?: ReactNode; className?: string; [k: string]: unknown };
const Button = HButton as ComponentType<AnyProps>;
const Label = HLabel as ComponentType<AnyProps>;
const DropdownRoot = Dropdown as unknown as ComponentType<AnyProps>;
const DropdownMenu = Dropdown.Menu as unknown as ComponentType<AnyProps>;
const DropdownItem = Dropdown.Item as unknown as ComponentType<AnyProps>;

const signInClass =
  "inline-flex h-10 items-center gap-2 rounded-full bg-sky-400 px-4 text-sm font-semibold text-slate-900 shadow-none transition-colors hover:bg-sky-300 data-[hovered]:bg-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:h-11 md:px-5 " +
  "group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:focus-visible:outline-[#003a78]";

const triggerClass =
  "h-10 rounded-full border border-white/25 bg-transparent px-2.5 text-sm font-semibold text-white shadow-none hover:bg-white/15 data-hovered:bg-white/15 sm:px-3 group-data-[variant=page]/header:border-[#003a78]/30 group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:hover:bg-sky-50 group-data-[variant=page]/header:data-[hovered]:bg-sky-50";

export function MenuAuthActions() {
  const t = useTranslations("Home.Menu");
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <Button variant="primary" className={signInClass} onPress={() => void authService.loginWithGoogle()}>
        <UserRound className="size-4" />
        <span className="hidden sm:inline">{t("signInWithGoogle")}</span>
        <span className="sm:hidden">{t("signIn")}</span>
      </Button>
    );
  }

  const displayName = user.name || (user.email ? user.email.split("@")[0] : "");

  return (
    <DropdownRoot>
      <Button variant="secondary" className={triggerClass} aria-label={displayName || user.email || t("signOut")}>
        {user.avatar ? (
          <Image
            src={user.avatar}
            width={24}
            height={24}
            alt={displayName}
            className="size-6 shrink-0 rounded-full object-cover ring-1 ring-white/30 group-data-[variant=page]/header:ring-[#003a78]/30"
          />
        ) : (
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20 text-[11px] font-bold text-white group-data-[variant=page]/header:bg-[#003a78]/10 group-data-[variant=page]/header:text-[#003a78]">
            {displayName ? displayName.charAt(0).toUpperCase() : <UserRound className="size-3.5" />}
          </span>
        )}
        {displayName ? <span className="hidden max-w-32 truncate sm:inline">{displayName}</span> : null}
      </Button>

      <Dropdown.Popover className="z-50 min-w-56 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl">
        <div className="mb-1 border-b border-slate-100 px-3 py-2">
          {displayName ? <p className="truncate text-xs font-bold text-slate-900">{displayName}</p> : null}
          {user.email ? <p className="truncate text-[11px] text-slate-500">{user.email}</p> : null}
        </div>

        <DropdownMenu
          onAction={(key: unknown) => {
            if (String(key) === "sign-out") void authService.logout();
          }}
        >
          <DropdownItem id="sign-out" textValue={t("signOut")} variant="danger" className="rounded-xl px-3 py-2.5 text-sm font-medium">
            <LogOut className="size-4 text-rose-500" />
            <Label>{t("signOut")}</Label>
          </DropdownItem>
        </DropdownMenu>
      </Dropdown.Popover>
    </DropdownRoot>
  );
}

export default MenuAuthActions;
