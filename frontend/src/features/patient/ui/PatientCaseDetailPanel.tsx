"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  AlertCircle, Calendar as CalendarIcon, ClipboardList, FileIcon, FileText, Image as ImageIcon, Loader2, Maximize2, RefreshCw, Send, X,
} from "lucide-react";
import { genderLabel, type CaseImageDto, type DoctorCaseDetail, type PatientQueueItem } from "@/src/features/doctor/types";
import { useDoctorStore } from "@/src/features/doctor/model/doctor.store";
import type { ReferralTarget } from "@/src/features/doctor/model/useReferralTargets.query";
import { describeIntake } from "@/src/features/patient/model/intakeSchemas";
import { formatAiLabel } from "@/src/shared/lib/formatAiLabel";
import { AiRiskBadge } from "@/src/features/doctor/ui/DoctorPatientQueue";
import { FOLLOW_UP_HOURS, followUpDateRange, formatFollowUpInput, isFollowUpInputValid, parseFollowUpInput } from "@/src/features/doctor/model/followUpSlots";

interface Props {
  summary: PatientQueueItem | null;
  detail: DoctorCaseDetail | undefined;
  isLoading: boolean;
  loadError: string | null;
  isSubmitting: boolean;
  hasNewerVersion: boolean;
  referralTargets: ReferralTarget[];
  onRetry: () => void;
  onAcceptNewVersion: () => void;
  onSubmit: () => void;
  onClose?: () => void;
}

function LightboxImage({
  image,
  alt,
  loadFailed,
}: {
  image: CaseImageDto;
  alt: string;
  loadFailed: string;
}) {
  const [fullFailed, setFullFailed] = useState(false);
  const [errored, setErrored] = useState(false);
  const src = !fullFailed ? image.url : (image.thumbUrl ?? image.url);

  if (errored) {
    return (
      <div className="text-stone-300 text-sm flex items-center gap-2">
        <FileIcon className="w-5 h-5" />
        {loadFailed}
      </div>
    );
  }

  return (
    <Image
      key={src}
      src={src}
      alt={alt}
      width={1600}
      height={1000}
      unoptimized
      onError={() => {
        if (!fullFailed && image.thumbUrl) {
          setFullFailed(true);
          return;
        }
        setErrored(true);
      }}
      className="h-auto max-h-[80vh] w-auto max-w-full rounded-lg object-contain"
    />
  );
}

export function PatientCaseDetailPanel({
  summary, detail, isLoading, loadError, isSubmitting, hasNewerVersion, referralTargets, onRetry, onAcceptNewVersion, onSubmit, onClose,
}: Props) {
  const t = useTranslations("CaseDetail");
  const tCommon = useTranslations("Common");
  const tRoot = useTranslations();
  const reviewDraft = useDoctorStore((s) => s.reviewDraft);
  const updateDraft = useDoctorStore((s) => s.updateDraft);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => { if (lightboxIndex === null) return; const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setLightboxIndex(null); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [lightboxIndex]);

  if (!summary) {
    return (
      <section className="bg-white rounded-3xl border border-stone-200/80 shadow-xs h-full min-h-[400px] flex items-center justify-center" aria-label={t("title")}>
        <div className="text-center space-y-3 p-8">
          <div className="w-14 h-14 rounded-2xl bg-stone-50 border border-stone-100 mx-auto flex items-center justify-center"><FileText className="w-6 h-6 text-stone-300" /></div>
          <p className="text-sm font-medium text-stone-500 max-w-[260px] leading-relaxed">{t("empty")}</p>
        </div>
      </section>
    );
  }

  const pending = detail?.status === "pending";
  const isEscalated = reviewDraft.status === "escalated";
  const images = detail?.images ?? [];
  const activeLightbox = lightboxIndex !== null ? images[lightboxIndex] ?? null : null;
  const intakeEntries = detail ? describeIntake(detail.intakeData ?? {}, detail.specialty, tRoot) : [];
  const referralValue = reviewDraft.referral?.toDoctorId
    ? `doctor:${reviewDraft.referral.toDoctorId}`
    : reviewDraft.referral?.toSpecialtyId ? `specialty:${reviewDraft.referral.toSpecialtyId}` : "";
  const followUpRange = followUpDateRange();
  const followUpParts = parseFollowUpInput(reviewDraft.followUpDate) ?? { date: followUpRange.min, hour: FOLLOW_UP_HOURS[0] };
  const hasValidFollowUp = Boolean(reviewDraft.followUpDate?.trim()) && isFollowUpInputValid(reviewDraft.followUpDate);
  const canSubmit = pending && !isSubmitting && !hasNewerVersion && reviewDraft.notes.trim().length > 0 &&
    (isEscalated ? referralValue !== "" : hasValidFollowUp);

  const onPickReceiver = (v: string) => {
    if (!v) { updateDraft({ referral: undefined }); return; }
    const [kind, id] = v.split(":");
    updateDraft({ referral: kind === "doctor" ? { toDoctorId: id } : { toSpecialtyId: id } });
  };

  const setFollowUp = (date: string, hour: number) => updateDraft({ followUpDate: date ? formatFollowUpInput(date, hour) : "" });

  return (
    <section className="bg-white rounded-3xl border border-stone-200/80 shadow-xs h-full flex flex-col" aria-label={t("title")}>
      <div className="p-5 border-b border-stone-100 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">{t("caseLabel")}</p>
          <h3 className="text-base sm:text-lg font-black text-stone-900 tracking-tight truncate">{t("submissionTitle", { name: detail?.name ?? summary.name })}</h3>
          <p className="text-xs text-stone-500 mt-1">{tCommon("code")}: {summary.id.slice(0, 8)} · {new Date(detail?.submissionDate ?? summary.submissionDate).toLocaleDateString("vi-VN")}</p>
        </div>
        <div className="shrink-0 flex items-start gap-2"><AiRiskBadge score={summary.aiRiskScore} status={summary.aiStatus} />{onClose && <button type="button" onClick={onClose} aria-label="Đóng" className="w-8 h-8 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-50 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>}</div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {isLoading ? (
          <div className="h-48 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-cyan-600" /></div>
        ) : loadError ? (
          <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 space-y-3">
            <p className="font-bold flex items-center gap-2"><AlertCircle className="w-4 h-4" />{t("loadFailedTitle")}</p>
            <p className="text-rose-800">{loadError}</p>
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-900 text-xs font-bold hover:bg-rose-100 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" />{tCommon("retry")}</button>
          </div>
        ) : detail && (
          <>
            {hasNewerVersion && (
              <div role="alert" className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-3">
                <p className="text-sm font-bold">{t("newerVersion.title")}</p>
                <p className="text-xs leading-relaxed">{t("newerVersion.description")}</p>
                <button type="button" onClick={onAcceptNewVersion} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold hover:bg-amber-800 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" />{t("newerVersion.reload")}</button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {([
                [t("fields.patient"), detail.name],
                [t("fields.ageGender"), t("ageGenderValue", { age: detail.age, gender: genderLabel(detail.gender, tCommon) })],
                [t("fields.status"), tCommon(`status.${detail.status}`)],
                [t("fields.createdAt"), new Date(detail.submissionDate).toLocaleString("vi-VN")],
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="p-3 rounded-2xl bg-stone-50 border border-stone-100">
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">{label}</p>
                  <p className="text-sm font-bold text-stone-900 mt-1 truncate">{value}</p>
                </div>
              ))}
            </div>

            {detail.status === "escalated" && <p className="px-3 py-2.5 rounded-2xl bg-rose-50 border border-rose-100 text-xs text-rose-800 font-medium">{t("escalation.pendingNotice")}</p>}

            <div>
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                <ClipboardList className="w-3.5 h-3.5 text-cyan-700" />{t("intake.title")}
                {detail.assessmentFormVersion ? <span className="text-[10px] font-semibold text-stone-400 normal-case tracking-normal">v{detail.assessmentFormVersion}</span> : null}
              </h4>
              {intakeEntries.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {intakeEntries.map((it) => (
                    <div key={it.key} className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-100 text-xs">
                      <span className="text-stone-500">{it.label}:</span>{" "}<span className="font-semibold text-stone-900">{it.value}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-xs text-stone-500">{t("intake.empty")}</p>}
            </div>

            <div>
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-cyan-700" />{t("images.title")}
                <span className="text-[10px] font-semibold text-stone-400 normal-case tracking-normal">({images.length})</span>
              </h4>
              {images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {images.map((img, idx) => (
                    <button key={img.id} type="button" aria-label={t("images.viewImageAria", { index: idx + 1 })} onClick={() => setLightboxIndex(idx)} className="group relative aspect-square rounded-xl overflow-hidden border border-stone-200 bg-stone-100 cursor-pointer">
                      <Image
                        src={img.thumbUrl ?? img.url}
                        alt={t("images.alt", { index: idx + 1 })}
                        fill
                        sizes="(max-width: 640px) 50vw, 33vw"
                        loading="lazy"
                        unoptimized
                        className="object-cover transition-transform group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center"><Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" /></div>
                      {img.analysis && (
                        <span className="absolute bottom-0 inset-x-0 bg-black/65 text-white text-[10px] font-semibold px-1.5 py-0.5 truncate">
                          {img.analysis.status === "completed" && img.analysis.riskScore !== null ? t("images.modelScore", { score: Math.round(img.analysis.riskScore * 10) / 10 }) : img.analysis.status === "failed" ? t("images.analysisFailed") : t("images.processing")}
                          {img.analysis.gradcamUrl ? " · Grad-CAM" : ""}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : <div className="p-4 rounded-2xl border border-dashed border-stone-200 text-center text-xs text-stone-400">{t("images.empty")}</div>}
            </div>

            {detail.status === "reviewed" ? (
              <p className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600">{t("processedNotice")}</p>
            ) : (
              <>
                {detail.status === "escalated" && <p className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{t("escalatedNotice")}</p>}
                <form onSubmit={(e) => { e.preventDefault(); if (canSubmit) void onSubmit(); }} className="space-y-4 pt-2 border-t border-stone-100">
                  <div>
                    <label htmlFor="review-notes" className="block text-xs font-bold text-stone-700 mb-1.5">{t("notes.label")}</label>
                    <textarea id="review-notes" rows={4} placeholder={t("notes.placeholder")} value={reviewDraft.notes} onChange={(e) => updateDraft({ notes: e.target.value })} className="w-full p-3 rounded-xl border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-cyan-600 bg-stone-50/50" required />
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-stone-700 mb-1.5">{t("action.title")}</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => updateDraft({ status: "reviewed", assessmentFormVersion: detail.assessmentFormVersion })} aria-pressed={!isEscalated} className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${!isEscalated ? "bg-emerald-600 text-white shadow-xs" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{t("action.review")}</button>
                      <button type="button" onClick={() => updateDraft({ status: "escalated", assessmentFormVersion: detail.assessmentFormVersion })} aria-pressed={isEscalated} className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${isEscalated ? "bg-rose-600 text-white shadow-xs" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{t("action.escalate")}</button>
                    </div>
                  </div>

                  {!isEscalated && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900"><CalendarIcon className="w-3.5 h-3.5 text-emerald-700" /><span>{t("followUp.label")}</span></div>
                      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px] gap-3 items-end">
                        <label className="block">
                          <span className="block text-[11px] font-semibold text-emerald-900 mb-1">{t("followUp.dateLabel", { default: "Ngày" })}</span>
                          <input type="date" value={followUpParts.date} min={followUpRange.min} max={followUpRange.max} onChange={(e) => setFollowUp(e.target.value, followUpParts.hour)} className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600" />
                        </label>
                        <label className="block">
                          <span className="block text-[11px] font-semibold text-emerald-900 mb-1">{t("followUp.hourLabel")}</span>
                          <select aria-label={t("followUp.hourLabel")} value={String(followUpParts.hour)} onChange={(e) => setFollowUp(followUpParts.date, Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600">
                            {FOLLOW_UP_HOURS.map((hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}
                          </select>
                        </label>
                      </div>
                      <p className="text-[11px] text-emerald-700">{t("followUp.hint")}</p>
                    </div>
                  )}

                  {isEscalated && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                      <label htmlFor="referral-target" className="block text-xs font-bold text-rose-900">{t("referral.label")}</label>
                      <select id="referral-target" value={referralValue} onChange={(e) => onPickReceiver(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-600">
                        <option value="">{t("referral.placeholder")}</option>
                        {referralTargets.map((rt) => <option key={`${rt.kind}:${rt.id}`} value={`${rt.kind}:${rt.id}`}>{rt.label}</option>)}
                      </select>
                      {referralTargets.length === 0 && <p className="text-[11px] text-rose-700">{t("referral.unavailable")}</p>}
                    </div>
                  )}

                  <button type="submit" disabled={!canSubmit} className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-stone-900 text-white hover:bg-stone-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-md">
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{isEscalated ? t("submit.escalate") : t("submit.review")}</span>
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </div>

      {activeLightbox && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t("images.lightboxAria")} onClick={() => setLightboxIndex(null)}>
          <button type="button" aria-label={t("images.closeAria")} onClick={() => setLightboxIndex(null)} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
          <div className="max-w-5xl w-full max-h-[90vh] flex items-center justify-center gap-3" onClick={(e) => e.stopPropagation()}>
            {images.length > 1 && <button type="button" aria-label={t("images.prevAria")} onClick={() => setLightboxIndex((i) => (i === null ? 0 : (i - 1 + images.length) % images.length))} className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer text-lg font-bold">‹</button>}
            <div className="relative flex-1 min-w-0 max-h-[90vh] flex flex-col items-center justify-center">
              <LightboxImage image={activeLightbox} alt={t("images.fullAlt")} loadFailed={t("images.loadFailed")} />
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                <a href={activeLightbox.url} target="_blank" rel="noreferrer noopener" className="px-3 py-1.5 rounded-lg bg-white/90 text-stone-900 text-xs font-bold hover:bg-white">{t("images.openOriginal")}</a>
                {activeLightbox.analysis?.gradcamUrl && <a href={activeLightbox.analysis.gradcamUrl} target="_blank" rel="noreferrer noopener" className="px-3 py-1.5 rounded-lg bg-rose-600/90 text-white text-xs font-bold hover:bg-rose-600">Grad-CAM</a>}
                {images.length > 1 && <span className="px-2.5 py-1.5 rounded-lg bg-black/50 text-white text-[11px] font-semibold">{(lightboxIndex ?? 0) + 1}/{images.length}</span>}
              </div>
              {activeLightbox.analysis && (
                <p className="mt-3 text-center text-xs text-stone-200">
                  {t("images.modelLabel")}: {formatAiLabel(activeLightbox.analysis.predictedLabel, tCommon) ?? t("images.noLabel")}
                  {activeLightbox.analysis.riskScore !== null ? ` · ${t("images.scoreLabel")} ${Math.round(activeLightbox.analysis.riskScore * 10) / 10}%` : ""}
                  {activeLightbox.analysis.gradcamUrl ? ` · ${t("images.gradcamAvailable")}` : ""}
                </p>
              )}
            </div>
            {images.length > 1 && <button type="button" aria-label={t("images.nextAria")} onClick={() => setLightboxIndex((i) => (i === null ? 0 : (i + 1) % images.length))} className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer text-lg font-bold">›</button>}
          </div>
        </div>
      )}
    </section>
  );
}
