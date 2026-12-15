// Việt Nam cố định UTC+7, không có DST. Dùng phép cộng offset thay cho
// Intl.DateTimeFormat vì hàm này được gọi trong vòng lặp tính khung giờ và
// trong mỗi lần đối soát lịch hẹn.
const VN_OFFSET_MS = 7 * 3600_000;

export type WorkSession = 'morning' | 'afternoon';

export const SESSION_HOURS: Record<WorkSession, number[]> = { morning: [8, 9, 10], afternoon: [14, 15, 16] };

export const toVnDate = (d: Date): string => new Date(d.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);

export const isIsoDate = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

export const vnDateTime = (date: string, hour: number): Date =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+07:00`);

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const sessionOf = (d: Date): WorkSession =>
  new Date(d.getTime() + VN_OFFSET_MS).getUTCHours() < 12 ? 'morning' : 'afternoon';
