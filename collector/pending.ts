import type { PendingDetail } from "./types";

/** Maximum Greenhouse detail fetches per run (requirement 1.7). */
export const DETAIL_CAP = 1500;

export type PlanInput = {
  /** Every Greenhouse job open now, from companies fetched successfully this run. */
  openJobs: readonly PendingDetail[];
  /** Uids already in history before today's update. */
  knownUids: ReadonlySet<string>;
  /** Contents of data/pending-details.json, oldest first. */
  queue: readonly PendingDetail[];
  /**
   * Tokens of Greenhouse companies that were skipped this run. We cannot tell
   * whether their queued jobs are still open, so those entries stay queued.
   */
  skippedTokens?: ReadonlySet<string>;
  cap?: number;
};

export type DetailPlan = {
  /** Fetch these now: queued open jobs first (in queue order), then new jobs. At most `cap`. */
  fetchNow: PendingDetail[];
  /** The new contents of data/pending-details.json. */
  queueNext: PendingDetail[];
};

/**
 * Decide which Greenhouse jobs get a detail fetch this run.
 * - Queued jobs that are still open go first (1.13), then new jobs, up to the cap (1.7).
 * - Everything over the cap is queued for the next run (1.12).
 * - Queued jobs that are no longer open are dropped (1.14).
 * - Known jobs that are not queued are never fetched (1.8).
 */
export function planDetailFetches(input: PlanInput): DetailPlan {
  const cap = Math.max(0, input.cap ?? DETAIL_CAP);
  const skipped = input.skippedTokens ?? new Set<string>();
  const openUids = new Set(input.openJobs.map((job) => job.uid));

  const seen = new Set<string>();
  const queuedOpen: PendingDetail[] = [];
  const queueInOrder: PendingDetail[] = [];
  for (const entry of input.queue) {
    if (seen.has(entry.uid)) continue;
    seen.add(entry.uid);
    queueInOrder.push(entry);
    if (!skipped.has(entry.token) && openUids.has(entry.uid)) queuedOpen.push(entry);
  }

  const fresh: PendingDetail[] = [];
  for (const job of input.openJobs) {
    if (input.knownUids.has(job.uid) || seen.has(job.uid)) continue;
    seen.add(job.uid);
    fresh.push(job);
  }

  const fetchNow = [...queuedOpen, ...fresh].slice(0, cap);
  const fetchingUids = new Set(fetchNow.map((job) => job.uid));

  const keptFromQueue = queueInOrder.filter(
    (entry) => skipped.has(entry.token) || (openUids.has(entry.uid) && !fetchingUids.has(entry.uid)),
  );
  const freshOverCap = fresh.filter((job) => !fetchingUids.has(job.uid));

  return { fetchNow, queueNext: [...keptFromQueue, ...freshOverCap] };
}
