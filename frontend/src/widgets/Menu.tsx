import { useTranslations } from "next-intl";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { Link } from "@/src/i18n/routing";
import { SwitchLanguage } from "./SwitchLanguage";
import { MenuAuthActions } from "@/src/features/auth/ui/MenuAuthActions";
import { MenuHeader } from "./MenuHeader";
import { MenuMobileOptions } from "./MenuMobileOptions";
import { MenuOptions } from "./MenuOptions";

export interface MultiOptions {
  buttonName: string;
  listOptions: { buttonChild: string; href: string }[];
}

export interface SingleOptions {
  buttonName: string;
  href: string;
}

export type MenuOption = SingleOptions | MultiOptions;

export default function Menu() {
  const t = useTranslations("Home.Menu");

  const specialties: MultiOptions = {
    buttonName: t("specialties"),
    listOptions: [
      { buttonChild: t("cancer"), href: APP_ROUTES.SPECIALTIES.ONCOLOGY },
      { buttonChild: t("kidney"), href: APP_ROUTES.SPECIALTIES.NEPHROLOGY },
      { buttonChild: t("cardio"), href: APP_ROUTES.SPECIALTIES.CARDIOLOGY },
    ],
  };

  const doctors: SingleOptions = { buttonName: t("doctors"), href: APP_ROUTES.DOCTORS };
  const schedule: SingleOptions = { buttonName: t("schedule"), href: APP_ROUTES.APPOINTMENTS };
  const about: SingleOptions = { buttonName: t("about"), href: APP_ROUTES.ABOUT };

  const data: MenuOption[] = [doctors, specialties, schedule, about];

  return (
    <MenuHeader>
      <div className="mx-auto flex h-full items-center justify-between gap-4 px-4 sm:px-8 lg:px-[6vw]">
        <div className="flex items-center gap-4">
          <Link
            href={APP_ROUTES.HOME}
            className="flex shrink-0 items-center"
            aria-label="Chickenguy Medical Center"
          >
            <WebLogo />
          </Link>

          <MenuOptions data={data} />
          <MenuMobileOptions multi={specialties} single={[doctors, schedule, about]} />
        </div>

        <div className="flex items-center gap-1">
          <SwitchLanguage />
          <MenuAuthActions signOutLabel={t("signOut")} historyLabel={t("myHistory")} />
        </div>
      </div>
    </MenuHeader>
  );
}

function WebLogo() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 190 48"
      width="170"
      height="43"
      fill="none"
      className="h-9 w-auto md:h-11"
    >
      <path d="M8 42C9 24 19 11 31 5C27 17 28 29 21 42Z" fill="#F2A71B" />
      <path d="M23 42C25 31 33 23 43 21C41 32 35 40 23 42Z" fill="#F7C948" />
      <text x="56" y="28" fontFamily="Inter, Arial, sans-serif" fontSize="22" fontWeight="600" fill="currentColor">
        Chickenguy
      </text>
      <text
        x="57"
        y="42"
        fontFamily="Inter, Arial, sans-serif"
        fontSize="8.5"
        letterSpacing="3"
        fill="currentColor"
        fillOpacity="0.8"
      >
        MEDICAL CENTER
      </text>
    </svg>
  );
}