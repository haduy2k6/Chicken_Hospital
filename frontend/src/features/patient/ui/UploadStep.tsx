"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Clock, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Status, usePatientStore } from "@/src/features/patient/model/patient.store";
import { DropZone } from "./DropZone";
import { PatientForm, PATIENT_FORM_ID } from "./PatientForm";
import { usePatientHistoryQuery, usePatientQuota, useSubmitPatientMutation } from "@/src/features/patient/model/usePatient.queries";
import { blockedMessage, type QuotaState } from "@/src/features/patient/model/quota";
import { errMsg } from "@/src/shared/lib/httpError";
import { Link, useRouter } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { authService } from "@/src/features/auth/api/auth.service";

const SPECIALTY = "oncology";
const STEPS = ["upload", "info"] as const;

const BTN =
  "inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed";

export function UploadStep() {
  const t = useTranslations("Patient");
  const tErrors = useTranslations("Common.errors");
  const router = useRouter();
  const status = usePatientStore((s) => s.status);
  const goToForm = usePatientStore((s) => s.goToForm);
  const backToUpload = usePatientStore((s) => s.backToUpload);
  const clearFiles = usePatientStore((s) => s.clearFiles);
  const storageError = usePatientStore((s) => s.error);
  const submissionSuccessMsg = usePatientStore((s) => s.submissionSuccessMsg);
  const setSubmissionSuccess = usePatientStore((s) => s.setSubmissionSuccess);
  const submitMutation = useSubmitPatientMutation(t);
  const { data: historyData } = usePatientHistoryQuery();
  const quota = usePatientQuota();
  const [error, setError] = useState<string | null>(null);

  const historyItems = historyData?.items;
  const hasPendingDiagnosis = useMemo(() => {
    if (!historyItems) return false;
    return historyItems.some((item) => {
      if (item.specialtyCode !== SPECIALTY || item.status !== "pending") return false;

      return (
        item.results.length === 0 ||
        item.results.some(
          (r) => !r.status || r.status === "pending" || r.status === "dispatched" || r.status === "processing",
        )
      );
    });
  }, [historyItems]);

  const step = status === Status.post ? 1 : 0;
  const isSubmitting = submitMutation.isPending;
  const isFormLocked = isSubmitting || hasPendingDiagnosis;

  const handleSubmit = async (values: Record<string, string>) => {
    const { files } = usePatientStore.getState();
    setError(null);

    if (!authService.requireLogin(t("messages.loginRequired"))) return;

    if (hasPendingDiagnosis) {
      setError(t("pending.error"));
      return;
    }

    if (quota.blocked) {
      setError(blockedMessage(t));
      return;
    }

    try {
      const res = await submitMutation.mutateAsync({ specialty: SPECIALTY, files, formValues: values });
      setSubmissionSuccess(res.message || t("submission.success"));
      clearFiles();
      router.push(APP_ROUTES.APPOINTMENTS);
    } catch (err) {
      setError(errMsg(err, t("actions.error"), tErrors));
    }
  };

  const handleNext = () => {
    if (!authService.requireLogin(t("messages.loginRequired"))) return;
    goToForm();
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6 rounded-2xl bg-white p-5 sm:p-7 shadow-sm border border-slate-200">
      <Stepper current={step} />

      <QuotaNotice quota={quota} />

      {hasPendingDiagnosis && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2 animate-fadeIn">
          <div className="flex items-start gap-2 font-semibold">
            <Clock className="w-5 h-5 text-amber-600 mt-0.5 shrink-0 animate-pulse" />
            <span>{t("pending.title")}</span>
          </div>
          <p className="text-xs text-amber-800 pl-7 leading-relaxed">
            {t("pending.body")}
          </p>
          <div className="pl-7 pt-1">
            <Link
              href={APP_ROUTES.APPOINTMENTS}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <span>{t("pending.link")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {submissionSuccessMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 font-medium animate-fadeIn">
          ✓ {submissionSuccessMsg}
        </div>
      )}

      {storageError && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {storageError}
        </p>
      )}

      {step === 0 ? (
        <DropZone disabled={isFormLocked} />
      ) : (
        <PatientForm onSubmit={handleSubmit} disabled={isFormLocked} />
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {step === 1 && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={backToUpload}
            className={`${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer`}
          >
            {t("actions.back")}
          </button>
        )}

        <button
          type={step === 0 ? "button" : "submit"}
          form={step === 0 ? undefined : PATIENT_FORM_ID}
          disabled={status === Status.empty || isSubmitting || quota.blocked || hasPendingDiagnosis}
          onClick={step === 0 ? handleNext : undefined}
          className={`${BTN} bg-cyan-700 text-white shadow-xs hover:bg-cyan-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none cursor-pointer`}
        >
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {hasPendingDiagnosis
            ? t("actions.waitingResult")
            : step === 0
              ? t("actions.next")
              : isSubmitting
                ? t("actions.submitting")
                : t("actions.submit")}
        </button>
      </div>
    </div>
  );
}

function QuotaNotice({ quota }: { quota: QuotaState & { known: boolean } }) {
  const t = useTranslations("Patient");
  if (!quota.known || quota.used === 0) return null;

  if (quota.blocked) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <span>{blockedMessage(t)}</span>
      </p>
    );
  }

  return (
    <p className="text-xs text-slate-500 font-medium">
      {t("quotaUsed", { used: quota.used, max: quota.max })}
    </p>
  );
}

function Stepper({ current }: { current: number }) {
  const t = useTranslations("Patient.steps");
  return (
    <ol className="flex w-full items-center gap-3">
      {STEPS.map((key, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={key} aria-current={active ? "step" : undefined} className="flex flex-1 items-center gap-2.5 last:flex-none">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                done || active ? "bg-cyan-700 text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {done ? <Check size={14} /> : i + 1}
            </span>
            <span className={`text-sm ${active ? "font-bold text-cyan-950" : "text-slate-500 font-medium"}`}>{t(key)}</span>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 transition-colors ${done ? "bg-cyan-700" : "bg-slate-200"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

export default UploadStep;
