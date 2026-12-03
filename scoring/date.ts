// Pure date helpers. All days are UTC calendar days, formatted YYYY-MM-DD.

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/** Convert a YYYY-MM-DD string or an ISO date-time to its UTC day. */
export function toDay(value: string): string {
  if (DAY_PATTERN.test(value)) return value;
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new Error(`Invalid date: ${value}`);
  return new Date(time).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(toDay(to)) - Date.parse(toDay(from))) / MS_PER_DAY);
}

/** The UTC day `days` after `day` (negative to go back). */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(toDay(day)) + days * MS_PER_DAY).toISOString().slice(0, 10);
}
