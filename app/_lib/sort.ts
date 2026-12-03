import type { BoardJob } from "../../board/types";

export type SortKey = "most-haunted" | "newest";

export const DEFAULT_SORT: SortKey = "most-haunted";

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * A sorted copy of `jobs`.
 * - "most-haunted": score high to low, then older first date first, then uid.
 * - "newest": newer first date first, then uid.
 * Dates are YYYY-MM-DD, so plain string comparison orders them correctly.
 */
export function sortJobs(jobs: readonly BoardJob[], key: SortKey): BoardJob[] {
  const copy = [...jobs];
  if (key === "newest") {
    return copy.sort((a, b) => byText(b.firstDate, a.firstDate) || byText(a.uid, b.uid));
  }
  return copy.sort((a, b) => b.score - a.score || byText(a.firstDate, b.firstDate) || byText(a.uid, b.uid));
}
