import type { ScoringJob } from "../scoring/types";
import type { SnapshotJob } from "./types";

/**
 * Turn a stored job back into the input scoring expects. Scoring only reads the
 * description for EVERGREEN, so the matched phrases stand in for the text. The
 * EVERGREEN signal gives the same result as it would with the full text.
 * Pure, with no I/O, so /board can use it. Re-exported from ./snapshot.
 */
export function toScoringJob(job: SnapshotJob): ScoringJob {
  return {
    uid: job.uid,
    company: job.company,
    ats: job.ats,
    title: job.title,
    url: job.url,
    descriptionText: job.evergreenPhrases.join(" "),
    requisitionKey: job.requisitionKey,
    firstPublished: job.firstPublished,
    updatedAt: job.updatedAt,
  };
}
