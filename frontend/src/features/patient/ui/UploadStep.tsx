"use client";

import { useEffect, useMemo, useState } from "react";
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
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { notify } from "@/src/shared/model/noticeStore";
import { alertError, alertWarn, btnPrimary, btnSecondary, card } from "@/src/shared/ui/styles";

const SPECIALTY = "oncology";
const STEPS = ["upload", "info"] as const;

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
  const submitMutation = useSubmitPatientMutation(t);
  const { data: historyData } = usePatientHistoryQuery();
  const quota = usePatientQuota();
  const isDoctor = useAuthStore((s) => s.user?.role === "doctor");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!submissionSuccessMsg) return;
    notify("success", submissionSuccessMsg);
    usePatientStore.setState({ submissionSuccessMsg: null });
  }, [submissionSuccessMsg]);

  const historyItems = historyData?.items;
  const hasPendingDiagnosis = useMemo(() => {
    if (!historyItems) return false;
    return historyItems.some((item) => {
      if (item.specialtyCode !== SPECIALTY || item.status !== "pending") return false;
      return (
        item.results.length === 0 ||
        item.results.some((r) => !r.status || r.status === "pending" || r.status === "dispatched" || r.status === "processing")
      );
    });
  }, [historyItems]);

  const step = status === Status.post ? 1 : 0;
  const isSubmitting = submitMutation.isPending;
  const isFormLocked = isSubmitting || hasPendingDiagnosis || isDoctor;

  const handleSubmit = async (values: Record<string, string>) => {
    const { files } = usePatientStore.getState();
    setError(null);

    if (!authService.requireLogin(t("messages.loginRequired"))) return;
    if (isDoctor) {
      setError(t("messages.doctorCannotSubmit"));
      return;
    }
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
      const message = res.message || t("submission.success");
      clearFiles();
      notify("success", message);
      router.push(APP_ROUTES.APPOINTMENTS);
    } catch (err) {
      const message = errMsg(err, t("actions.error"), tErrors);
      setError(message);
      notify("error", message);
    }
  };

  const handleNext = () => {
    if (!authService.requireLogin(t("messages.loginRequired"))) return;
    if (isDoctor) return;
    goToForm();
  };

  return (
    <div className={`${card} flex w-full max-w-2xl flex-col gap-6 p-5 sm:p-7`}>
      <Stepper current={step} />
      <QuotaNotice quota={quota} />

      {isDoctor && (
        <div className={`${alertWarn} flex-col gap-2`} role="status">
          <div className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <span>{t("messages.doctorCannotSubmit")}</span>
          </div>
        </div>
      )}

      {hasPendingDiagnosis && (
        <div className={`${alertWarn} flex-col gap-2`} role="status">
          <div className="flex items-start gap-2 font-semibold">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 animate-pulse text-amber-600" />
            <span>{t("pending.title")}</span>
          </div>
          <p className="pl-7 text-xs leading-relaxed text-amber-800">{t("pending.body")}</p>
          <div className="pl-7 pt-1">
            <Link
              href={APP_ROUTES.APPOINTMENTS}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-900"
            >
              <span>{t("pending.link")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {storageError && <p role="status" className={alertWarn}>{storageError}</p>}

      {step === 0 ? <DropZone disabled={isFormLocked} /> : <PatientForm onSubmit={handleSubmit} disabled={isFormLocked} />}

      {error && <p role="alert" className={alertError}>{error}</p>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {step === 1 && (
          <button type="button" disabled={isSubmitting} onClick={backToUpload} className={btnSecondary}>
            {t("actions.back")}
          </button>
        )}

        <button
          type={step === 0 ? "button" : "submit"}
          form={step === 0 ? undefined : PATIENT_FORM_ID}
          disabled={status === Status.empty || isSubmitting || quota.blocked || hasPendingDiagnosis || isDoctor}
          onClick={step === 0 ? handleNext : undefined}
          className={btnPrimary}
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
      <p role="alert" className={alertError}>
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <span>{blockedMessage(t)}</span>
      </p>
    );
  }

  return <p className="text-xs font-medium text-slate-500">{t("quotaUsed", { used: quota.used, max: quota.max })}</p>;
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
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${done || active ? "bg-cyan-700 text-white" : "bg-slate-100 text-slate-500"}`}>
              {done ? <Check size={14} /> : i + 1}
            </span>
            <span className={`text-sm ${active ? "font-bold text-cyan-950" : "font-medium text-slate-500"}`}>{t(key)}</span>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 transition-colors ${done ? "bg-cyan-700" : "bg-slate-200"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

export default UploadStep;
