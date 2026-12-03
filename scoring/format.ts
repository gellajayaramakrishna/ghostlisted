// Plain-language formatting for evidence text. Pure and locale-independent:
// the same input always gives the same words, on the server and in the browser.
import { toDay } from "./date";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 1234567 becomes "1,234,567". */
export function formatInteger(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "2013-03-08" (or an ISO date-time) becomes "8 Mar 2013". */
export function formatDay(value: string): string {
  const [year, month, day] = toDay(value).split("-").map(Number) as [number, number, number];
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * How long ago, in words.
 * - up to 60 days: "today", "1 day ago", "45 days ago"
 * - over 60 days, up to a year: "4 months ago"
 * - over a year: "10 years ago (3,889 days)"
 */
export function describeAge(days: number): string {
  const d = Math.max(0, Math.floor(days));
  if (d === 0) return "today";
  if (d <= 60) return `${plural(d, "day")} ago`;
  if (d <= 365) return `${plural(Math.min(11, Math.floor(d / 30.4375)), "month")} ago`;
  return `${plural(Math.floor(d / 365.25), "year")} ago (${formatInteger(d)} days)`;
}
