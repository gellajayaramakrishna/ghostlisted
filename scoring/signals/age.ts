import type { ScoringContext, ScoringJob, Signal } from "../types";
import { daysBetween, toDay } from "../date";
import { describeAge, formatDay } from "../format";

function pointsForAge(days: number): number {
  if (days <= 30) return 0;
  if (days <= 90) return 15;
  if (days <= 180) return 30;
  return 45;
}

/**
 * AGE: days since firstPublished, or since firstSeen when firstPublished is null.
 * 0-30 days: 0 pts, 31-90: 15, 91-180: 30, 181+: 45.
 */
export function ageSignal(job: ScoringJob, ctx: ScoringContext): Signal {
  const published = job.firstPublished !== null;
  const date = toDay(published ? job.firstPublished! : ctx.entry.firstSeen);
  const days = Math.max(0, daysBetween(date, ctx.today));
  const points = pointsForAge(days);

  const when = formatDay(date);
  const ago = describeAge(days);
  let evidence: string;
  if (!published) {
    evidence = `First seen by Ghostlisted on ${when}, ${ago}. No publish date was available.`;
  } else if (job.ats === "ashby") {
    evidence = `Listed as published on ${when}, ${ago}. Ashby's date can be a re-publish date.`;
  } else {
    evidence = `First published on ${when}, ${ago}.`;
  }

  return { id: "AGE", fired: points > 0, points, evidence };
}
