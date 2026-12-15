"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Globe } from "lucide-react";
import { useUiStore } from "@/src/shared/model/uiStore";
import { usePathname, useRouter } from "@/src/i18n/routing";
import { HeaderDropdown } from "./HeaderDropdown";
import { headerMenuItem, headerPageControl } from "./headerStyles";

type Locale = "vi" | "en";
const LOCALES = [
  { id: "vi" as const, label: "Tiếng Việt" },
  { id: "en" as const, label: "English" },
];
const TRIGGER_CLASS =
  "inline-flex size-10 min-w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-transparent text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 " +
  headerPageControl;

export function SwitchLanguage() {
  const t = useTranslations("Home.Menu");
  const language = useUiStore((s) => s.language) as Locale;
  const setLanguage = useUiStore((s) => s.setLanguage);
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const onSelect = (next: Locale) => {
    if (next === language) return;
    setLanguage(next);
    startTransition(() => router.replace(pathname, { locale: next }));
  };

  return (
    <HeaderDropdown
      label={t("language")}
      trigger={({ open, toggle, triggerId }) => (
        <button
          id={triggerId}
          type="button"
          aria-label={t("language")}
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={isPending}
          onClick={toggle}
          className={TRIGGER_CLASS}
        >
          <Globe className="size-5" />
        </button>
      )}
    >
      {LOCALES.map(({ id, label }) => {
        const active = id === language;
        return (
          <button
            key={id}
            type="button"
            role="menuitemradio"
            aria-checked={active}
            onClick={() => onSelect(id)}
            className={`${headerMenuItem} ${active ? "text-sky-800" : ""}`}
          >
            <Check className={`size-4 shrink-0 ${active ? "opacity-100" : "opacity-0"}`} />
            {label}
          </button>
        );
      })}
    </HeaderDropdown>
  );
}

export default SwitchLanguage;
