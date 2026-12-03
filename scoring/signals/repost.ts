import type { ScoringContext, ScoringJob, Signal } from "../types";
import { daysBetween, toDay } from "../date";
import { formatDay } from "../format";

const POINTS = 25;
const MIN_GAP_DAYS = 14;

export type EarlierPosting = { uid: string; date: string; reason: string };

/**
 * Other postings in history with the same requisitionKey, or the same company,
 * normalized title and description hash, whose first date is at least 14 days
 * before this job's first date. Closer postings are treated as multi-location
 * copies and left out. First date is firstPublished, else firstSeen.
 * Sorted by date, then uid.
 */
export function earlierPostings(job: ScoringJob, ctx: ScoringContext): EarlierPosting[] {
  const jobFirst = toDay(job.firstPublished ?? ctx.entry.firstSeen);
  const earlier: EarlierPosting[] = [];

  for (const [uid, other] of Object.entries(ctx.history.jobs)) {
    if (uid === job.uid) continue;

    const sameRequisition =
      job.requisitionKey !== null && other.requisitionKey === job.requisitionKey;
    const sameContent =
      other.company === job.company &&
      other.titleKey === ctx.entry.titleKey &&
      other.descriptionHash === ctx.descriptionHash;
    if (!sameRequisition && !sameContent) continue;

    const date = toDay(other.firstPublished ?? other.firstSeen);
    if (daysBetween(date, jobFirst) < MIN_GAP_DAYS) continue;

    earlier.push({
      uid,
      date,
      reason: sameRequisition ? "same requisition key" : "same company, title and description",
    });
  }

  return earlier.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}

/** REPOST: at least one earlier posting (see `earlierPostings`). 25 points. */
export function repostSignal(job: ScoringJob, ctx: ScoringContext): Signal {
  const earlier = earlierPostings(job, ctx);

  if (earlier.length === 0) {
    return {
      id: "REPOST",
      fired: false,
      points: 0,
      evidence: `No posting with the same requisition key, or the same company, title and description, was first dated ${MIN_GAP_DAYS} or more days before this one.`,
    };
  }

  // Evidence never shows internal ids: a count, the company, and the oldest date.
  const oldest = formatDay(earlier[0]!.date);
  const evidence =
    earlier.length === 1
      ? `An earlier posting of the same role at ${job.company} first appeared on ${oldest}.`
      : `${earlier.length} earlier postings of the same role at ${job.company}, the oldest from ${oldest}.`;
  return { id: "REPOST", fired: true, points: POINTS, evidence };
}
