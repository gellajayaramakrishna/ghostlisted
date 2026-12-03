import type { BoardJob } from "../../board/types";
import { sortJobs } from "./sort";

/** Postings shown on a company page (requirement 4.3). */
export const TOP_POSTINGS = 20;

/** A company's most haunted postings, by the same order as the home page. */
export function mostHauntedFor(jobs: readonly BoardJob[], slug: string, limit = TOP_POSTINGS): BoardJob[] {
  return sortJobs(
    jobs.filter((job) => job.companySlug === slug),
    "most-haunted",
  ).slice(0, limit);
}

/**
 * Whole-number percentages of alive, fading and ghost that always add up to 100
 * (largest remainder), so printed shares never read 99% or 101%. All zeros when
 * there are no postings.
 */
export function sharePercents(alive: number, fading: number, ghost: number): [number, number, number] {
  const counts = [alive, fading, ghost];
  const total = alive + fading + ghost;
  if (total <= 0) return [0, 0, 0];

  const exact = counts.map((n) => (n * 100) / total);
  const result = exact.map(Math.floor);
  let left = 100 - result.reduce((sum, n) => sum + n, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    result[index]! += 1;
    left -= 1;
  }
  return [result[0]!, result[1]!, result[2]!];
}
