"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle, ArrowRight, CalendarCheck, CheckCircle2, Clock, FileText, Loader2,
  PlusCircle, RefreshCw, Share2, ShieldCheck, Stethoscope, Trash2,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { useConfirmReferralMutation, useDeleteCaseMutation, usePatientHistoryQuery } from "@/src/features/patient/model/usePatient.queries";
import type { CaseStatus, PatientHistoryAppointment, PatientHistoryItem } from "@/src/features/patient/types";
import { fmtDateTime } from "@/src/shared/lib/date";
import { errMsg } from "@/src/shared/lib/httpError";
import { formatAiLabel } from "@/src/shared/lib/formatAiLabel";
import { BookAppointment } from "./BookAppointment";

const isActiveAppt = (a: PatientHistoryAppointment | null): a is PatientHistoryAppointment =>
  !!a && (a.status === "scheduled" || a.status === "confirmed");
const EMPTY_HISTORY: PatientHistoryItem[] = [];

export function AppointmentsWorkspace() {
  const t = useTranslations("AppointmentsWorkspace");
  const tErrors = useTranslations("Common.errors");
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, error, refetch, isFetching } = usePatientHistoryQuery();
  const history = data?.items ?? EMPTY_HISTORY;
  const quota = data?.quota;

  const statusMeta: Record<CaseStatus, { label: string; className: string }> = {
    pending: { label: t("status.pending"), className: "bg-amber-100 text-amber-900" },
    reviewed: { label: t("status.reviewed"), className: "bg-emerald-100 text-emerald-900" },
    escalated: { label: t("status.escalated"), className: "bg-rose-100 text-rose-900" },
  };

  const upcoming = useMemo(() => {
    return history
      .filter((i) => isActiveAppt(i.appointment))
      .sort((a, b) => new Date(a.appointment!.scheduledAt).getTime() - new Date(b.appointment!.scheduledAt).getTime());
  }, [history]);

  return (
    <div className="w-full max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-xl font-black text-stone-900">{t("profileOf", { name: user?.name || t("defaultPatient") })}</h2>
          <p className="text-xs text-stone-500">
            {user?.email || t("patientAccount")}
            {quota ? ` • ${t("usedQuota", { used: quota.used, max: quota.max })}` : ""}
          </p>
        </div>

        {quota?.blocked ? (
          <span className="text-xs font-semibold text-rose-800 max-w-56">
            {t("quotaBlocked")}
          </span>
        ) : (
          <Link
            href={APP_ROUTES.PATIENT}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("newScreening")}</span>
          </Link>
        )}
      </div>

      {upcoming.length > 0 && (
        <section className="space-y-3" aria-label={t("upcomingTitle")}>
          <h3 className="text-sm font-black text-stone-900 flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-cyan-700" />
            {t("upcomingTitle")}
          </h3>
          {upcoming.map((item) => {
            const a = item.appointment!;
            return (
              <div key={a.id} className="bg-cyan-50/60 border border-cyan-100 rounded-2xl p-4 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-stone-900">{fmtDateTime(a.scheduledAt)}</p>
                  <p className="text-xs text-stone-600">
                    {a.doctorName ? a.doctorName : t("attendingDoctor")}
                    {a.hospital ? ` • ${a.hospital}` : ""}
                  </p>
                  {a.note && <p className="text-xs text-stone-500">{a.note}</p>}
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-cyan-100 text-cyan-900 uppercase tracking-wider shrink-0">
                  {a.status === "confirmed" ? t("confirmed") : t("scheduled")}
                </span>
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-4" aria-label={t("recordsTitle")}>
        <h3 className="text-sm font-black text-stone-900 flex items-center gap-2">
          <FileText className="w-4 h-4 text-amber-700" />
          {t("recordsTitle")}
        </h3>

        {isLoading ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-stone-200/80 shadow-xs">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-amber-600 mb-3" />
            <p className="text-sm font-semibold text-stone-600">{t("loading")}</p>
          </div>
        ) : error ? (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-5 text-sm text-red-800 flex items-center justify-between gap-3">
            <span>{errMsg(error, tErrors("generic"), tErrors)}</span>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 text-xs font-bold underline-offset-2 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              {t("retry")}
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs space-y-3">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500" />
            <h3 className="text-base font-bold text-stone-800">{t("empty.title")}</h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              {t("empty.body")}
            </p>
            <div className="pt-2">
              <Link href={APP_ROUTES.PATIENT} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800">
                <span>{t("newScreening")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          history.map((item) => (
            <CaseCard key={item.id} item={item} statusMeta={statusMeta} patientName={user?.name ?? ""} />
          ))
        )}
      </section>
    </div>
  );
}

function CaseCard({
  item,
  statusMeta,
  patientName,
}: {
  item: PatientHistoryItem;
  statusMeta: Record<CaseStatus, { label: string; className: string }>;
  patientName: string;
}) {
  const t = useTranslations("AppointmentsWorkspace");
  const tAi = useTranslations("Common.ai");
  const tErrors = useTranslations("Common.errors");
  const confirmReferral = useConfirmReferralMutation();
  const deleteCase = useDeleteCaseMutation();
  const [armed, setArmed] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const meta = statusMeta[item.status];
  const appt = isActiveAppt(item.appointment) ? item.appointment : null;

  const needsNameConfirm = item.status === "escalated" || (item.status === "reviewed" && !!appt);
  const nameMatches = !needsNameConfirm
    ? true
    : !!confirmName.trim() &&
      confirmName.trim().toLocaleLowerCase() === patientName.trim().toLocaleLowerCase();

  return (
    <article className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs hover:border-amber-300 transition-all space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-800">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-stone-900 text-sm">
              {t("case.title", {
                specialty: item.specialtyName ?? t("case.defaultSpecialty"),
                id: item.id.slice(0, 8),
              })}
            </h4>
            <p className="text-xs text-stone-400 flex items-center gap-1 mt-0.5">
              <Clock className="w-3.5 h-3.5" />
              {fmtDateTime(item.submissionDate)}
            </p>
          </div>
        </div>
        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider shrink-0 ${meta.className}`}>{meta.label}</span>
      </div>

      {item.status === "pending" || !item.review ? (
        <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-xs text-amber-800 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{t("pendingNotice")}</span>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-100 text-xs text-stone-700 space-y-1">
          <p className="font-bold text-stone-900 flex items-center gap-1.5">
            <Stethoscope className="w-3.5 h-3.5 text-cyan-700" />
            <span>
              {t("review.title")}
              {item.review.doctorName ? ` ${t("review.byDoctor", { doctor: item.review.doctorName })}` : ""}
              {item.review.hospital ? ` ${t("review.atHospital", { hospital: item.review.hospital })}` : ""}
            </span>
          </p>
          <p className="leading-relaxed pl-5 whitespace-pre-line">{item.review.notes}</p>
          <p className="pl-5 text-[11px] text-stone-400">
            {t("review.concludedAt", { date: fmtDateTime(item.review.reviewedAt) })}
          </p>
        </div>
      )}

      {item.results.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-stone-800">{t("ai.title")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {item.results.map((result, index) => (
              <div key={`${item.id}-result-${index}`} className="flex gap-3 rounded-xl border border-stone-100 bg-stone-50 p-3">
                <a href={result.imageUrl} target="_blank" rel="noreferrer" className="shrink-0">
                  <Image
                    src={result.gradcamUrl ?? result.imageUrl}
                    alt={result.gradcamUrl ? t("ai.gradcamAlt") : t("ai.imageAlt")}
                    width={80}
                    height={80}
                    unoptimized
                    className="h-20 w-20 rounded-lg object-cover"
                  />
                </a>
                <div className="text-xs text-stone-600">
                  {result.status === "completed" ? (
                    <>
                      <p className="font-semibold text-stone-900">{formatAiLabel(result.predictedLabel, tAi)}</p>
                      {result.riskScore !== null && <p>{t("ai.modelScore", { score: result.riskScore.toFixed(1) })}</p>}
                      {result.gradcamUrl && <a href={result.gradcamUrl} target="_blank" rel="noreferrer" className="text-cyan-800 underline">{t("ai.viewArea")}</a>}
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 font-medium">
                      {result.status === "failed" ? (
                        <p className="text-red-600">{t("ai.failed")}</p>
                      ) : (
                        <p className="flex items-center gap-1.5 text-amber-700">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>
                            {result.status === "pending"
                              ? t("ai.queued")
                              : result.status === "dispatched"
                                ? t("ai.dispatched")
                                : t("ai.processing")}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                  <p className="mt-1 text-[10px] text-stone-400">{t("ai.disclaimer")}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {item.status === "reviewed" &&
        (appt ? (
          <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-100 text-xs text-cyan-900 flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 shrink-0" />
            <span>{t("followUp", { date: fmtDateTime(appt.scheduledAt) })}</span>
          </div>
        ) : (
          <BookAppointment caseId={item.id} />
        ))}

      {item.status === "escalated" && (
        <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-100 text-xs text-rose-900 space-y-2">
          <p className="font-bold flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" />
            <span>
              {item.referral?.targetLabel
                ? t("referral.to", { target: item.referral.targetLabel })
                : t("referral.default")}
            </span>
          </p>
          {item.referral?.reason && <p className="pl-5 leading-relaxed">{item.referral.reason}</p>}
          {!armed ? (
            <button type="button" onClick={() => setArmed(true)} className="ml-5 mt-1 px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold hover:bg-rose-800 cursor-pointer">
              {t("referral.confirm")}
            </button>
          ) : (
            <div className="ml-5 mt-1 space-y-2">
              <p className="flex items-start gap-1.5 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                {t("referral.warning")}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={confirmReferral.isPending}
                  onClick={() => confirmReferral.mutate(item.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
                >
                  {confirmReferral.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {t("referral.agree")}
                </button>
                <button type="button" disabled={confirmReferral.isPending} onClick={() => setArmed(false)} className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white font-bold cursor-pointer">
                  {t("referral.cancel")}
                </button>
              </div>
            </div>
          )}

          {confirmReferral.isError && (
            <p role="alert" className="ml-5 text-red-700 font-semibold">
              {errMsg(confirmReferral.error, tErrors("generic"), tErrors)}
            </p>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-stone-100">
        {!deleteArmed ? (
          <button
            type="button"
            onClick={() => setDeleteArmed(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t("delete.button")}
          </button>
        ) : (
          <div className="space-y-2 rounded-xl bg-rose-50/60 border border-rose-100 p-3">
            <p className="flex items-start gap-1.5 text-[11px] font-semibold text-rose-900">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              {needsNameConfirm ? t("delete.sensitiveWarning", { name: patientName }) : t("delete.warning")}
            </p>
            {needsNameConfirm && (
              <input
                type="text"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={t("delete.namePlaceholder")}
                aria-label={t("delete.namePlaceholder")}
                className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-rose-500"
              />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleteCase.isPending || !nameMatches}
                onClick={() => deleteCase.mutate({ caseId: item.id, confirmName: needsNameConfirm ? confirmName.trim() : undefined })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 text-white text-[11px] font-bold hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
              >
                {deleteCase.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t("delete.confirm")}
              </button>
              <button
                type="button"
                disabled={deleteCase.isPending}
                onClick={() => {
                  setDeleteArmed(false);
                  setConfirmName("");
                }}
                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-[11px] font-bold cursor-pointer"
              >
                {t("delete.cancel")}
              </button>
            </div>
            {needsNameConfirm && patientName === "" && (
              <p className="text-[11px] text-rose-700">{t("delete.nameMissing")}</p>
            )}
          </div>
        )}
        {deleteCase.isError && (
          <p role="alert" className="mt-2 text-[11px] font-semibold text-red-700">
            {errMsg(deleteCase.error, tErrors("generic"), tErrors)}
          </p>
        )}
      </div>
    </article>
  );
}

export default AppointmentsWorkspace;
