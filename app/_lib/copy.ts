import type { BoardJob, BoardState } from "../../board/types";
import { daysBetween } from "../../scoring/date";
import { describeAge, formatDay } from "../../scoring/format";

// User-facing strings shared across pages. Wording follows the product rules:
// neutral and factual, nothing that accuses an employer. A test scans this file.

export const COPY = {
  siteName: "Ghostlisted",
  tagline: "See which job postings show stale signals, and the evidence behind each one.",
  description:
    "Daily snapshots of public job boards, scored from dated evidence. See which postings show stale signals and why. You decide what it means.",
  footerPrivacy: "No accounts. No tracking. Saved jobs stay in your browser.",
  footerEvidence: "Every score comes from dated evidence in public job boards.",
  headlineNote:
    "Fading and ghost postings count as looking stale. Alive postings can still carry a minor signal, such as being a few months old.",
  noSignals: "No stale signals found",
  locationMissing: "Location not listed",
} as const;

export const SCORE_CAP = 100;

export type StateMeta = {
  label: string;
  blurb: string;
  /** Inclusive score range. */
  min: number;
  max: number;
};

export const STATE_META: Readonly<Record<BoardState, StateMeta>> = {
  ALIVE: { label: "Alive", blurb: "Few or no stale signals", min: 0, max: 29 },
  FADING: { label: "Fading", blurb: "Some stale signals", min: 30, max: 59 },
  GHOST: { label: "Ghost", blurb: "Many stale signals", min: 60, max: 100 },
};

export const STATES: readonly BoardState[] = ["ALIVE", "FADING", "GHOST"];

/** Counts always use en-US grouping, so the server and the browser agree. */
export function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

/** Postings that look stale: FADING and GHOST. ALIVE ones may still carry a minor signal. */
export function staleCount(totals: { fading: number; ghost: number }): number {
  return totals.fading + totals.ghost;
}

/** "X of Y tracked postings look stale" (requirement 2.1). */
export function headlineText(stale: number, total: number): string {
  return `${formatCount(stale)} of ${formatCount(total)} tracked postings look stale`;
}

/**
 * The first-date line on a card and in the drawer, with the age in words:
 * "Published 8 Apr 2016, 10 years ago (3,889 days)". `today` is the snapshot date.
 */
export function firstDateLabel(job: Pick<BoardJob, "firstDate" | "firstDateSource" | "ats">, today: string): string {
  const date = formatDay(job.firstDate);
  const base =
    job.firstDateSource === "first-seen"
      ? `First seen ${date}`
      : job.ats === "ashby"
        ? `Listed as published ${date}`
        : `Published ${date}`;
  return `${base}, ${describeAge(daysBetween(job.firstDate, today))}`;
}
