"use client";

import { useTransition, type ComponentType, type Key, type ReactNode } from "react";
import { Button as HButton, Dropdown, Label as HLabel } from "@heroui/react";
import { Globe } from "lucide-react";
import { useUiStore } from "@/src/shared/model/uiStore";
import { usePathname, useRouter } from "@/src/i18n/routing";

type AnyProps = { children?: ReactNode; className?: string; [k: string]: unknown };
const Button = HButton as ComponentType<AnyProps>;
const Label = HLabel as ComponentType<AnyProps>;
const DropdownRoot = Dropdown as unknown as ComponentType<AnyProps>;
const DropdownMenu = Dropdown.Menu as unknown as ComponentType<AnyProps>;
const DropdownItem = Dropdown.Item as unknown as ComponentType<AnyProps>;

type Locale = "vi" | "en";
const LOCALES = [
  { id: "vi" as const, label: "Tiếng Việt" },
  { id: "en" as const, label: "English" },
];
const TRIGGER_CLASS =
  "size-10 min-w-10 rounded-full border border-white/25 bg-transparent text-white shadow-none hover:bg-white/15 data-[hovered]:bg-white/15 " +
  "group-data-[variant=page]/header:border-[#003a78]/30 group-data-[variant=page]/header:text-[#003a78] " +
  "group-data-[variant=page]/header:hover:bg-sky-50 group-data-[variant=page]/header:data-[hovered]:bg-sky-50";

export function SwitchLanguage() {
  const language = useUiStore((s) => s.language) as Locale;
  const setLanguage = useUiStore((s) => s.setLanguage);
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const onAction = (key: Key) => {
    const next = String(key) as Locale;
    if (next === language) return;
    setLanguage(next);
    startTransition(() => router.replace(pathname, { locale: next }));
  };

  return (
    <DropdownRoot>
      <Button isIconOnly isDisabled={isPending} aria-label="Switch language" variant="secondary" className={TRIGGER_CLASS}>
        <Globe className="size-5" />
      </Button>
      <Dropdown.Popover placement="bottom end" className="min-w-36 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl">
        <DropdownMenu aria-label="Language" selectionMode="single" disallowEmptySelection selectedKeys={[language]} onAction={onAction}>
          <Dropdown.Section>
            {LOCALES.map(({ id, label }) => (
              <DropdownItem key={id} id={id} textValue={label} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-700 data-hovered:bg-sky-50 data-hovered:text-sky-800">
                <Dropdown.ItemIndicator />
                <Label>{label}</Label>
              </DropdownItem>
            ))}
          </Dropdown.Section>
        </DropdownMenu>
      </Dropdown.Popover>
    </DropdownRoot>
  );
}

export default SwitchLanguage;