import { hashText, normalizeText } from "./hash";
import type { History, HistoryEntry, Job } from "./types";

/** The jobs fetched for one company, from a fetch that succeeded (even if empty). */
export type CompanyResult = { company: string; jobs: Job[] };

export function emptyHistory(): History {
  return { jobs: {}, companyCounts: {} };
}

function isoToDay(iso: string | null): string | null {
  if (iso === null) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString().slice(0, 10);
}

function appendDistinct(list: string[], value: string | null): string[] {
  return value === null || list.includes(value) ? list : [...list, value];
}

/**
 * Fold today's fetched jobs into history. Pure: returns a new History.
 * - New uid: firstSeen = lastSeen = today (2.5).
 * - Known uid: lastSeen = today, firstSeen unchanged (2.6).
 * - updatedAt values and content hashes are kept as distinct lists, in order seen (2.2, 2.3).
 * - firstPublished is stored once known and never overwritten.
 * - Open-job count per company per day, only for companies in `results` (2.4, 1.11).
 * Entries for jobs not seen today are left untouched.
 */
export function updateHistory(history: History, results: CompanyResult[], today: string): History {
  const jobs: Record<string, HistoryEntry> = { ...history.jobs };
  const companyCounts: History["companyCounts"] = { ...history.companyCounts };

  for (const { company, jobs: fetched } of results) {
    companyCounts[company] = { ...companyCounts[company], [today]: fetched.length };

    for (const job of fetched) {
      const previous = jobs[job.uid];
      const contentHash = hashText(`${job.title}\n${job.descriptionText}`);
      const base = {
        lastSeen: today,
        descriptionHash: hashText(job.descriptionText),
        company: job.company,
        titleKey: normalizeText(job.title),
        requisitionKey: job.requisitionKey,
      };

      jobs[job.uid] = previous
        ? {
            ...previous,
            ...base,
            updatedAts: appendDistinct(previous.updatedAts, job.updatedAt),
            contentHashes: appendDistinct(previous.contentHashes, contentHash),
            firstPublished: previous.firstPublished ?? isoToDay(job.firstPublished),
          }
        : {
            ...base,
            firstSeen: today,
            updatedAts: appendDistinct([], job.updatedAt),
            contentHashes: [contentHash],
            firstPublished: isoToDay(job.firstPublished),
          };
    }
  }

  return { jobs, companyCounts };
}

/**
 * Greenhouse's list endpoint has no first_published. Once we have fetched it,
 * history remembers the day, so later snapshots carry it forward.
 * Call this with the history from before today's update.
 */
export function carryForwardFirstPublished(jobs: Job[], history: History): Job[] {
  return jobs.map((job) => {
    if (job.firstPublished !== null) return job;
    const day = history.jobs[job.uid]?.firstPublished;
    return day ? { ...job, firstPublished: `${day}T00:00:00.000Z` } : job;
  });
}
