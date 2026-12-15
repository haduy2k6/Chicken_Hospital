import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { ShieldCheck, Stethoscope, PhoneCall, MapPin } from "lucide-react";
import { footerHeadingCls, footerLinkCls, sectionPad } from "./sectionStyles";

const linkCls = footerLinkCls;
const headingCls = footerHeadingCls;

export default function Footer() {
  const t = useTranslations("Home.Footer");
  const year = new Date().getFullYear();

  return (
    <footer className={`w-full bg-brand-deep text-sky-100/80 pt-16 pb-12 ${sectionPad} border-t border-white/10`}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/15">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Image src="/chicken-guy-logo.webp" alt={t("brand.logoAlt")} width={480} height={270} className="h-9 w-auto brightness-200 sm:h-10" />
            <span className="px-2 py-0.5 rounded-full bg-sky-400/15 text-sky-200 text-[10px] font-bold border border-sky-300/30">
              {t("brand.badge")}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-sky-100/75 font-normal">{t("brand.mission")}</p>
          <div className="flex flex-col gap-2 pt-2 text-xs text-sky-100/75">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-300" />
              <span>{t("brand.security")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-sky-300" />
              <span>{t("brand.withDoctors")}</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className={headingCls}>{t("patient.title")}</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href={APP_ROUTES.SPECIALTIES.ONCOLOGY} className={linkCls}>{t("patient.sendImage")}</Link></li>
            <li><Link href={APP_ROUTES.SPECIALTIES.ONCOLOGY} className={linkCls}>{t("patient.warningSigns")}</Link></li>
            <li><Link href={APP_ROUTES.APPOINTMENTS} className={linkCls}>{t("patient.schedule")}</Link></li>
            <li className="text-sky-100/75">{t("patient.anonymity")}</li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className={headingCls}>{t("doctor.title")}</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href={APP_ROUTES.DOCTORS} className={linkCls}>{t("doctor.team")}</Link></li>
            <li><Link href={APP_ROUTES.DOCTOR} className={linkCls}>{t("doctor.shifts")}</Link></li>
            <li><Link href={APP_ROUTES.SPECIALTIES.NEPHROLOGY} className={linkCls}>{t("doctor.nephrology")}</Link></li>
            <li><Link href={APP_ROUTES.SPECIALTIES.CARDIOLOGY} className={linkCls}>{t("doctor.cardiology")}</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className={headingCls}>{t("support.title")}</h4>
          <div className="space-y-2 text-xs text-sky-100/75">
            <p className="font-semibold text-white">{t("support.hotlineLabel")}</p>
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <PhoneCall className="w-4 h-4 text-sky-300" />
              <span>1800 6868 (Toll-Free)</span>
            </div>
            <p>{t("support.hours")}</p>
            <div className="flex items-center gap-2 pt-1">
              <MapPin className="w-4 h-4 text-sky-300/70" />
              <span>{t("support.location")}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <p className="text-[11px] text-sky-100/60 max-w-2xl leading-relaxed">
          <strong className="text-sky-100/80">{t("disclaimerLabel")}</strong> {t("disclaimerText")}
        </p>
        <p className="text-xs text-sky-100/60 flex items-center justify-center gap-1 shrink-0">
          <span>{t("copyright", { year })}</span>
        </p>
      </div>
    </footer>
  );
}