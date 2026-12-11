"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { getIntakeSchema, intakeDefaults, ONCOLOGY_SECTIONS, type IntakeField } from "@/src/features/patient/model/intakeSchemas";

export const PATIENT_FORM_ID = "patient-form";

const ONCOLOGY_FIELDS = getIntakeSchema("oncology");
const DEFAULTS = intakeDefaults(ONCOLOGY_FIELDS);
const FIELD_BY_KEY = new Map(ONCOLOGY_FIELDS.map((f) => [f.key, f]));
const SECTIONS = ONCOLOGY_SECTIONS.map((s) => ({
  key: s.key,
  fields: s.keys.map((k) => FIELD_BY_KEY.get(k)).filter(Boolean) as IntakeField[],
}));

export function PatientForm({ onSubmit, disabled }: { onSubmit: (values: Record<string, string>) => void; disabled?: boolean }) {
  const t = useTranslations("Patient.form");
  const [values, setValues] = useState<Record<string, string>>(DEFAULTS);
  const setField = (key: string, val: string) => setValues((prev) => ({ ...prev, [key]: val }));

  return (
    <form
      id={PATIENT_FORM_ID}
      className={`flex w-full flex-col gap-5 ${disabled ? "opacity-60 pointer-events-none" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        const fd = new FormData(e.currentTarget);
        onSubmit({ ...DEFAULTS, ...Object.fromEntries(fd) as Record<string, string> });
      }}
    >
      {SECTIONS.map(({ key, fields }) => (
        <fieldset key={key} disabled={disabled} className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-xs space-y-4">
          <legend className="px-2 text-sm font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-600" />
            <span>{t(`sections.${key}`)}</span>
          </legend>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fields.map((f) =>
              f.type === "number" ? (
                <div key={f.key} className="flex flex-col gap-1.5">
                  <label htmlFor={`field-${f.key}`} className="text-xs font-semibold text-slate-700">
                    {t(`fields.${f.key}`)} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={`field-${f.key}`}
                    name={f.key}
                    type="number"
                    inputMode="numeric"
                    min={f.min ?? 0}
                    max={f.max ?? 150}
                    required
                    value={values[f.key] ?? f.defaultValue ?? ""}
                    onChange={(e) => setField(f.key, e.target.value)}
                    placeholder={t("agePlaceholder")}
                    className="h-10 rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:bg-white focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                  />
                </div>
              ) : (
                <div key={f.key} role="radiogroup" aria-label={t(`fields.${f.key}`)} className="flex flex-col justify-between gap-1.5 p-2.5 rounded-xl border border-slate-200/70 bg-slate-50/40 hover:bg-slate-50 transition-colors">
                  <span className="text-xs font-semibold text-slate-700 leading-snug">{t(`fields.${f.key}`)}</span>
                  <div className="flex rounded-lg bg-slate-200/70 p-0.5 border border-slate-300/60 self-start sm:self-auto w-full">
                    {f.options.map((o) => {
                      const checked = (values[f.key] ?? f.defaultValue) === o.value;
                      return (
                        <label key={o.value} className={`flex-1 text-center py-1.5 px-2 rounded-md text-xs font-semibold cursor-pointer transition-all select-none ${checked ? (o.value === "Yes" ? "bg-amber-600 text-white shadow-xs font-bold" : "bg-cyan-700 text-white shadow-xs font-bold") : "text-slate-600 hover:text-slate-900 hover:bg-white/50"}`}>
                          <input type="radio" name={f.key} value={o.value} required checked={checked} onChange={() => setField(f.key, o.value)} className="sr-only" />
                          <span>{t(o.labelKey.replace("Patient.form.options.", "options."))}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ),
            )}
          </div>
        </fieldset>
      ))}
    </form>
  );
}

export default PatientForm;
