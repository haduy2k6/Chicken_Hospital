"use client";

import type { ComponentType, Key, ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { LogOut, FileText, Stethoscope, Sparkles, UserRound } from "lucide-react";
import { Button as HButton, Dropdown, Label as HLabel } from "@heroui/react";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { authService } from "@/src/features/auth/api/auth.service";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { useRouter } from "@/src/i18n/routing";

type AnyProps = { children?: ReactNode; className?: string; [k: string]: unknown };
const Button = HButton as ComponentType<AnyProps>;
const Label = HLabel as ComponentType<AnyProps>;
const DropdownRoot = Dropdown as unknown as ComponentType<AnyProps>;
const DropdownMenu = Dropdown.Menu as unknown as ComponentType<AnyProps>;
const DropdownItem = Dropdown.Item as unknown as ComponentType<AnyProps>;

const signInClass =
  "inline-flex h-10 items-center gap-2 rounded-full bg-sky-400 px-4 text-sm font-semibold text-slate-900 shadow-none transition-colors hover:bg-sky-300 data-[hovered]:bg-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:h-11 md:px-5 " +
  "group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:focus-visible:outline-[#003a78]";

export function MenuAuthActions({ signOutLabel, historyLabel }: { signOutLabel: string; historyLabel: string }) {
  const t = useTranslations("Home.Menu");
  const router = useRouter();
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

  const isDoctor = user.role === "doctor";
  const workspace = isDoctor ? APP_ROUTES.DOCTOR : APP_ROUTES.PATIENT;

  return (
    <DropdownRoot>
      <Button
        variant="secondary"
        className="h-10 rounded-full border border-white/25 bg-transparent px-2.5 text-sm font-semibold text-white shadow-none hover:bg-white/15 data-hovered:bg-white/15 sm:px-3 group-data-[variant=page]/header:border-[#003a78]/30 group-data-[variant=page]/header:text-[#003a78] group-data-[variant=page]/header:hover:bg-sky-50 group-data-[variant=page]/header:data-[hovered]:bg-sky-50"
      >
        {user.avatar ? (
          <Image src={user.avatar} width={20} height={20} alt={user.name} className="size-5 rounded-full object-cover ring-1 ring-white/30 group-data-[variant=page]/header:ring-[#003a78]/30" />
        ) : (
          <div className="grid size-5 place-items-center rounded-full bg-white/20 text-[10px] font-bold text-white group-data-[variant=page]/header:bg-[#003a78]/10 group-data-[variant=page]/header:text-[#003a78]">
            {user.name.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="hidden max-w-28 truncate lg:inline">{user.name}</span>
      </Button>

      <Dropdown.Popover className="z-50 min-w-56 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl">
        <div className="mb-1 border-b border-slate-100 px-3 py-2">
          <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
          {user.email ? <p className="truncate text-[11px] text-slate-500">{user.email}</p> : null}
          <p className="mt-0.5 text-[10px] font-semibold text-sky-700">{isDoctor ? t("doctorAccount") : t("patientAccount")}</p>
        </div>

        <DropdownMenu
          onAction={(key: Key) => {
            const action = String(key);
            if (action === "sign-out") {
              void authService.logout();
              return;
            }
            router.push(action);
          }}
        >
          <DropdownItem id={workspace} textValue={t("mainFeatures")} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 data-[hovered]:bg-sky-50">
            {isDoctor ? <Stethoscope className="size-4 text-sky-700" /> : <Sparkles className="size-4 text-amber-600" />}
            <Label>{isDoctor ? t("doctorWorkspace") : t("cancerScreening")}</Label>
          </DropdownItem>
          {!isDoctor ? (
            <DropdownItem id={APP_ROUTES.APPOINTMENTS} textValue={historyLabel} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 data-[hovered]:bg-sky-50">
              <FileText className="size-4 text-slate-500" />
              <Label>{historyLabel}</Label>
            </DropdownItem>
          ) : null}
          <DropdownItem id="sign-out" textValue={signOutLabel} variant="danger" className="rounded-xl px-3 py-2.5 text-sm font-medium">
            <LogOut className="size-4 text-rose-500" />
            <Label>{signOutLabel}</Label>
          </DropdownItem>
        </DropdownMenu>
      </Dropdown.Popover>
    </DropdownRoot>
  );
}

export default MenuAuthActions;