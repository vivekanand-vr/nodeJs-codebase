/** Calendar days in the learner's local time zone, as "YYYY-MM-DD" keys (streaks, activity). */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function dateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** Whole days from `a` to `b` (rounded, so a DST shift doesn't make it 0.96). */
export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((parseDateKey(b).getTime() - parseDateKey(a).getTime()) / 86_400_000);
}

export const isDateKey = (v: unknown): v is DateKey => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
