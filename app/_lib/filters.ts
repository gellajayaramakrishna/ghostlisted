import type { BoardJob, BoardState } from "../../board/types";

export type Filters = {
  /** Words to find in the title or company. Every word must match. */
  text: string;
  /** A company slug, or "" for all companies. */
  company: string;
  /** States to show. Empty means all states. */
  states: readonly BoardState[];
  /** Text to find in the location. */
  location: string;
};

export const NO_FILTERS: Filters = { text: "", company: "", states: [], location: "" };

/** True when any filter is set. */
export function hasFilters(filters: Filters): boolean {
  return (
    filters.text.trim() !== "" ||
    filters.company !== "" ||
    filters.states.length > 0 ||
    filters.location.trim() !== ""
  );
}

/**
 * Jobs that match every filter that is set. Text and location ignore case.
 * Text is split into words, and each word must appear in the company or title,
 * so "stripe engineer" finds an engineer role at Stripe. Order is kept.
 */
export function filterJobs(jobs: readonly BoardJob[], filters: Filters): BoardJob[] {
  const words = filters.text.toLowerCase().split(/\s+/).filter(Boolean);
  const location = filters.location.trim().toLowerCase();

  return jobs.filter((job) => {
    if (filters.company !== "" && job.companySlug !== filters.company) return false;
    if (filters.states.length > 0 && !filters.states.includes(job.state)) return false;
    if (location !== "" && !job.location.toLowerCase().includes(location)) return false;
    if (words.length > 0) {
      const haystack = `${job.company} ${job.title}`.toLowerCase();
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}
