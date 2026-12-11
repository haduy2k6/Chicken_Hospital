import type { SpecialtyCode } from "@/src/features/doctor/types";

export type IntakeField =
  | { key: string; type: "number"; labelKey: string; min?: number; max?: number; defaultValue?: string }
  | { key: string; type: "choice"; labelKey: string; options: ReadonlyArray<{ value: string; labelKey: string }>; defaultValue?: string };

const opt = (value: string, labelKey: string) => ({ value, labelKey });
const yesNo = (yes: string, no: string, defaultValue = "No") => ({ options: [opt("No", no), opt("Yes", yes)] as const, defaultValue });

const P = "Patient.form";
const N = "NephrologyForm";
const yn = (key: string) => ({ key, type: "choice" as const, labelKey: `${P}.fields.${key}`, ...yesNo(`${P}.options.yes`, `${P}.options.no`, "No") });

export const INTAKE_SCHEMAS: Record<SpecialtyCode, readonly IntakeField[]> = {
  oncology: [
    { key: "age", type: "number", labelKey: `${P}.fields.age`, min: 10, max: 100 },
    { key: "gender", type: "choice", labelKey: `${P}.fields.gender`, options: [opt("Male", `${P}.options.male`), opt("Female", `${P}.options.female`)], defaultValue: "Male" },
    yn("tobacco"), yn("alcohol"), yn("betelQuid"), yn("hpv"), yn("sunExposure"), yn("oralHygiene"), yn("familyHistory"), yn("immune"),
    { key: "diet", type: "choice", labelKey: `${P}.fields.diet`, options: [opt("Low", `${P}.options.low`), opt("Moderate", `${P}.options.moderate`), opt("High", `${P}.options.high`)], defaultValue: "Moderate" },
    yn("lesions"), yn("bleeding"), yn("swallowing"), yn("patches"),
  ],
  nephrology: [
    { key: "age", type: "number", labelKey: `${P}.fields.age`, min: 10, max: 110, defaultValue: "48" },
    { key: "gender", type: "choice", labelKey: `${P}.fields.gender`, options: [opt("Male", `${P}.options.male`), opt("Female", `${P}.options.female`)], defaultValue: "Male" },
    { key: "creatinine", type: "number", labelKey: `${N}.fields.creatinine`, defaultValue: "1.3" },
    { key: "systolic", type: "number", labelKey: `${N}.fields.systolic`, defaultValue: "135" },
    { key: "diastolic", type: "number", labelKey: `${N}.fields.diastolic`, defaultValue: "85" },
    { key: "proteinuria", type: "choice", labelKey: `${N}.fields.proteinuria`, options: [
      opt("negative", `${N}.options.proteinuria.negative`), opt("trace", `${N}.options.proteinuria.trace`), opt("1plus", `${N}.options.proteinuria.1plus`), opt("2plus", `${N}.options.proteinuria.2plus`), opt("3plus", `${N}.options.proteinuria.3plus`),
    ], defaultValue: "trace" },
  ],
  cardiology: [],
};

export const ONCOLOGY_SECTIONS = [
  { key: "general", keys: ["age", "gender"] },
  { key: "risk", keys: ["tobacco", "alcohol", "betelQuid", "hpv", "sunExposure", "oralHygiene", "familyHistory", "immune", "diet"] },
  { key: "symptoms", keys: ["lesions", "bleeding", "swallowing", "patches"] },
] as const;

export function getIntakeSchema(specialty?: string | null) {
  return specialty && specialty in INTAKE_SCHEMAS ? INTAKE_SCHEMAS[specialty as SpecialtyCode] : [];
}

export function intakeDefaults(fields: readonly IntakeField[]) {
  const out: Record<string, string> = {};
  for (const f of fields) if (f.defaultValue !== undefined) out[f.key] = f.defaultValue;
  return out;
}

const cache = new Map<string, { labels: Map<string, string>; values: Map<string, string> }>();
function mapsFor(specialty?: string | null) {
  const key = specialty ?? "";
  const cached = cache.get(key);
  if (cached) return cached;
  const labels = new Map<string, string>();
  const values = new Map<string, string>();
  for (const f of getIntakeSchema(key)) {
    labels.set(f.key, f.labelKey);
    if (f.type === "choice") for (const o of f.options) values.set(o.value, o.labelKey);
  }
  const built = { labels, values };
  cache.set(key, built);
  return built;
}

type T = (key: string, values?: Record<string, string | number>) => string;
export function describeIntake(data: Record<string, unknown>, specialty?: string | null, t?: T) {
  const m = mapsFor(specialty);
  return Object.entries(data).map(([key, v]) => {
    const raw = String(v);
    const labelKey = m.labels.get(key);
    const valueKey = m.values.get(raw);
    return { key, label: t && labelKey ? t(labelKey) : key, value: t && valueKey ? t(valueKey) : raw };
  });
}
