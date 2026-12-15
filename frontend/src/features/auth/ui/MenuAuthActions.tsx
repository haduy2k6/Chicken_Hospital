"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { LogOut, UserRound } from "lucide-react";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { authService } from "@/src/features/auth/api/auth.service";
import { HeaderDropdown } from "@/src/widgets/HeaderDropdown";
import { headerMenuItem, headerPageAuth, headerPageAvatar, headerPageControl } from "@/src/widgets/headerStyles";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";

const signInClass =
  "inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-sky-400 px-4 text-sm font-semibold text-slate-900 shadow-none transition-colors hover:bg-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:h-11 md:px-5 " +
  headerPageAuth;

const triggerClass =
  "inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-white/25 bg-transparent px-2.5 text-sm font-semibold text-white shadow-none transition-colors hover:bg-white/15 sm:px-3 " +
  headerPageControl;

export function MenuAuthActions() {
  const t = useTranslations("Home.Menu");
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <button type="button" className={signInClass} onClick={() => void authService.loginWithGoogle()}>
        <UserRound className="size-4" />
        <span className="hidden sm:inline">{t("signInWithGoogle")}</span>
        <span className="sm:hidden">{t("signIn")}</span>
      </button>
    );
  }

  const displayName = user.name || (user.email ? user.email.split("@")[0] : "");

  return (
    <HeaderDropdown
      label={displayName || user.email || t("signOut")}
      trigger={({ open, toggle, triggerId }) => (
        <button
          id={triggerId}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={displayName || user.email || t("signOut")}
          onClick={toggle}
          className={triggerClass}
        >
          {user.avatar ? (
            <Image
              src={user.avatar}
              width={24}
              height={24}
              alt={displayName}
              className={`size-6 shrink-0 rounded-full object-cover ring-1 ring-white/30 ${headerPageAvatar}`}
            />
          ) : (
            <span className={`grid size-6 shrink-0 place-items-center rounded-full bg-white/20 text-[11px] font-bold text-white ${headerPageAvatar}`}>
              {displayName ? displayName.charAt(0).toUpperCase() : <UserRound className="size-3.5" />}
            </span>
          )}
          {displayName ? <span className="hidden max-w-32 truncate sm:inline">{displayName}</span> : null}
        </button>
      )}
    >
      <div className="mb-1 border-b border-slate-100 px-3 py-2">
        {user.email ? <p className="truncate text-[11px] text-slate-500">{user.email}</p> : null}
      </div>
      {user.role =="doctor" &&(
        <button
            type="button"
            role="menuitem"
          >
            <Link href={APP_ROUTES.DOCTOR}>Workspace</Link>
          </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => void authService.logout()}
        className={`${headerMenuItem} text-rose-600 hover:bg-rose-50 hover:text-rose-700`}
      >
        <LogOut className="size-4 text-rose-500" />
        {t("signOut")}
      </button>
    </HeaderDropdown>
  );
}

export default MenuAuthActions;
