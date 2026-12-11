import { addDays, vnToday } from "@/src/shared/lib/date";
import { FOLLOW_UP_HOURS, FOLLOW_UP_MAX_DAYS } from "@/src/shared/config/schedule";

export { FOLLOW_UP_HOURS };

const INPUT_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;
const pad2 = (n: number) => String(n).padStart(2, "0");
const toIso = (date: string, hour: number) => `${date}T${pad2(hour)}:00:00+07:00`;
const isIsoDate = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const isHour = (h: number): h is (typeof FOLLOW_UP_HOURS)[number] => (FOLLOW_UP_HOURS as readonly number[]).includes(h);

export interface FollowUpInputParts { date: string; hour: number }

export const vietnamDate = () => vnToday();
export const addDaysToVietnamDate = (date: string, days: number) => addDays(date, days);

export function followUpDateRange() {
  const min = vnToday();
  return { min, max: addDays(min, FOLLOW_UP_MAX_DAYS) };
}

export function formatFollowUpInput(date: string, hour: number) {
  return `${date}T${pad2(hour)}:00`;
}

export function parseFollowUpInput(value: string | undefined | null): FollowUpInputParts | null {
  const m = INPUT_RE.exec(value?.trim() ?? "");
  if (!m) return null;
  const date = m[1];
  const hour = Number(m[2]);
  if (m[3] !== "00" || !isHour(hour) || !isIsoDate(date)) return null;
  return { date, hour };
}

export function toFollowUpIso(value: string | undefined | null): string | null {
  const parts = parseFollowUpInput(value);
  if (!parts) return null;
  const d = new Date(toIso(parts.date, parts.hour));
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === parts.date ? d.toISOString() : null;
}

export function isFollowUpInputValid(value: string | undefined | null): boolean {
  const iso = toFollowUpIso(value);
  if (!iso) return false;
  const at = new Date(iso).getTime();
  const now = Date.now();
  return at > now && at <= now + FOLLOW_UP_MAX_DAYS * 86_400_000;
}
