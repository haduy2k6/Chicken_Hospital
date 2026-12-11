"use client";

import { useState } from "react";
import { Activity, ArrowRight, CheckCircle2, Loader2, Send, Sparkles, Stethoscope } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { useAuthStore } from "@/src/features/auth/model/auth.store";
import { authService } from "@/src/features/auth/api/auth.service";
import { usePatientQuota, useSubmitPatientMutation } from "@/src/features/patient/model/usePatient.queries";
import { blockedMessage } from "@/src/features/patient/model/quota";
import { errMsg } from "@/src/shared/lib/httpError";
import { getIntakeSchema, intakeDefaults, type IntakeField } from "@/src/features/patient/model/intakeSchemas";

interface KidneyResult { egfr: number; stage: string; recommendations: string[] }
type T = ((key: string) => string) & { raw: (key: string) => unknown };

function computeEgfr(creatinine: number, age: number, female: boolean): number {
  const kappa = female ? 0.7 : 0.9;
  const alpha = creatinine <= kappa ? (female ? -0.329 : -0.411) : -1.209;
  const base = female ? 144 : 141;
  return Math.round(base * Math.pow(creatinine / kappa, alpha) * Math.pow(0.993, age));
}

function classify(egfr: number, t: T): KidneyResult {
  const stageKey = egfr >= 90 ? "g1" : egfr >= 60 ? "g2" : egfr >= 45 ? "g3a" : egfr >= 30 ? "g3b" : egfr >= 15 ? "g4" : "g5";
  return { egfr, stage: t(`stages.${stageKey}.stage`), recommendations: t.raw(`stages.${stageKey}.recommendations`) as string[] };
}

const INPUT = "w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-cyan-600";
const FIELDS = getIntakeSchema("nephrology");
const DEFAULTS = intakeDefaults(FIELDS);
const BASIC_KEYS = new Set(["age", "gender", "creatinine", "proteinuria"]);
const BASIC = FIELDS.filter((f) => BASIC_KEYS.has(f.key));
const BP = FIELDS.filter((f) => !BASIC_KEYS.has(f.key));

export function NephrologyIntakeForm() {
  const t = useTranslations("NephrologyForm");
  const tPatient = useTranslations("Patient");
  const tErrors = useTranslations("Common.errors");
  const tRoot = useTranslations();
  const user = useAuthStore((s) => s.user);
  const quota = usePatientQuota();
  const submit = useSubmitPatientMutation(tPatient);

  const [values, setValues] = useState<Record<string, string>>(DEFAULTS);
  const [result, setResult] = useState<KidneyResult | null>(null);
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (k: string, v: string) => setValues((p) => ({ ...p, [k]: v }));
  const label = (f: IntakeField) => tRoot(f.labelKey);

  const renderField = (f: IntakeField) => (
    <label key={f.key} className="space-y-1.5 text-xs font-bold text-stone-700">
      {label(f)}
      {f.type === "number" ? (
        <input type="number" min={f.min ?? 0} max={f.max ?? 300} step={f.key === "creatinine" ? "0.05" : "1"} required value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} className={INPUT} />
      ) : (
        <select value={values[f.key] ?? f.defaultValue ?? ""} onChange={(e) => set(f.key, e.target.value)} className={`${INPUT} bg-white`}>
          {f.options.map((o) => <option key={o.value} value={o.value}>{tRoot(o.labelKey)}</option>)}
        </select>
      )}
    </label>
  );

  const handleEvaluate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setSentMsg(null);
    setResult(classify(computeEgfr(Number(values.creatinine), Number(values.age), values.gender === "Female"), t));
  };

  const handleSend = async () => {
    setError(null);
    if (!authService.requireLogin()) return;
    if (!user || user.role !== "patient") return setError(t("errors.notPatient"));
    if (quota.blocked) return setError(blockedMessage(tPatient));
    try {
      const res = await submit.mutateAsync({ specialty: "nephrology", files: [], formValues: values });
      setSentMsg(res.message || t("sent"));
    } catch (err) { setError(errMsg(err, undefined, tErrors)); }
  };

  return (
    <div className="w-full max-w-4xl bg-white rounded-3xl border border-stone-200/90 shadow-xl overflow-hidden">
      <div className="bg-linear-to-r from-cyan-600 via-teal-600 to-cyan-700 p-6 sm:p-8 text-white">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-bold mb-3 backdrop-blur-xs"><Sparkles className="w-3.5 h-3.5" /><span>{t("badge")}</span></div>
        <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("title")}</h3>
        <p className="text-cyan-100 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">{t("subtitle")}</p>
      </div>

      <form onSubmit={handleEvaluate} className="p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{BASIC.map(renderField)}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">{BP.map(renderField)}</div>
        <div className="pt-3 flex justify-end">
          <button type="submit" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer">
            <Activity className="w-4 h-4" /><span>{t("calculate")}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="m-6 sm:m-8 p-6 rounded-2xl bg-stone-50 border border-stone-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div><div className="text-xs text-stone-500 font-bold uppercase tracking-wider">{t("result.title")}</div><h4 className="text-xl sm:text-2xl font-black text-stone-900 mt-0.5">{result.stage}</h4></div>
            <div className="flex items-center gap-2"><span className="text-3xl font-black text-cyan-700">{result.egfr}</span><span className="text-xs font-bold text-stone-500">{t("result.unit")}</span></div>
          </div>
          <ul className="space-y-1.5 text-xs text-stone-600">
            {result.recommendations.map((rec) => <li key={rec} className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" /><span>{rec}</span></li>)}
          </ul>
          <div className="pt-3 border-t border-stone-200 space-y-3">
            <span className="block text-[11px] text-stone-500 italic">{t("result.disclaimer")}</span>
            {sentMsg ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-xs font-semibold text-emerald-800">✓ {sentMsg}</p>
                <Link href={APP_ROUTES.APPOINTMENTS} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-colors"><Stethoscope className="w-3.5 h-3.5 text-cyan-400" /><span>{t("result.viewRecords")}</span><ArrowRight className="w-3.5 h-3.5" /></Link>
              </div>
            ) : (
              <button type="button" onClick={handleSend} disabled={submit.isPending} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer">
                {submit.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-cyan-400" />}
                <span>{user ? t("send") : t("sendSignIn")}</span>
              </button>
            )}
            {error && <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default NephrologyIntakeForm;
