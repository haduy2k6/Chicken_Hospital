import { useTranslations } from "next-intl";
import { Calendar, CheckCircle2 } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import type { PublicDoctor } from "@/src/features/schedule/api/schedule.service";

export function DoctorCard({ doc }: { doc: PublicDoctor }) {
  const t = useTranslations("Home.Doctor.Section4");
  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs hover:shadow-lg hover:border-cyan-200 transition-all duration-300 flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-800 text-white font-black text-lg flex items-center justify-center shadow-xs shrink-0">
            {doc.name.trim().split(" ").slice(-1)[0]?.[0] ?? "B"}
          </div>
          <div>
            {doc.degree && <span className="text-[11px] font-bold text-cyan-700 uppercase tracking-wider">{doc.degree}</span>}
            <h3 className="font-bold text-base text-slate-900 leading-snug">{doc.name}</h3>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {doc.specialties.map((s) => (
            <span key={s.code} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700">
              {s.name}
            </span>
          ))}
        </div>

        {doc.bio && <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{doc.bio}</p>}

        <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
          {doc.hospital && (
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-medium text-slate-800">{doc.hospital}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-500">{t("experience")}</span>
            <span className="font-semibold text-slate-800">{t("years", { count: doc.experienceYears })}</span>
          </div>
        </div>
      </div>

      <div className="pt-5">
        <Link
          href={APP_ROUTES.APPOINTMENTS}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold transition-colors shadow-2xs"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>{t("bookAppointment")}</span>
        </Link>
      </div>
    </div>
  );
}

export default DoctorCard;
