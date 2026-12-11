export const MAX_CASES_PER_PATIENT = 4;

export interface QuotaCase {
  id: string;
  createdAt: Date;
}

export interface Quota {
  used: number;
  max: number;
  remaining: number;
  blocked: boolean;
}

export function buildQuota(cases: QuotaCase[]): Quota {
  const used = cases.length;
  return {
    used,
    max: MAX_CASES_PER_PATIENT,
    remaining: Math.max(0, MAX_CASES_PER_PATIENT - used),
    blocked: used >= MAX_CASES_PER_PATIENT,
  };
}
