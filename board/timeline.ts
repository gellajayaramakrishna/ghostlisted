import { toDay } from "../scoring/date";
import { formatDay } from "../scoring/format";
import { earlierPostings } from "../scoring/signals/repost";
import type { ScoringContext, ScoringJob } from "../scoring/types";
import type { TimelineEvent } from "./types";

const ATS_LABEL: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

const KIND_RANK: Record<TimelineEvent["kind"], number> = {
  "first-published": 0,
  "first-seen": 0,
  "earlier-posting": 1,
  updated: 2,
};

/** The job's first date and where it came from. Same rule the AGE and REPOST signals use. */
export function firstDateOf(
  job: ScoringJob,
  ctx: ScoringContext,
): { date: string; source: "published" | "first-seen" } {
  return job.firstPublished !== null
    ? { date: toDay(job.firstPublished), source: "published" }
    : { date: toDay(ctx.entry.firstSeen), source: "first-seen" };
}

/** "lever:Palantir:79c3f906" becomes "Lever ". Unknown prefixes give nothing, so no id is ever shown. */
function atsPrefix(uid: string): string {
  const name = ATS_LABEL[uid.split(":")[0] ?? ""];
  return name ? `${name} ` : "";
}

/** Only http and https links. Anything else is dropped. */
function httpUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:" ? value : undefined;
  } catch {
    return undefined;
  }
}

function dayOrNull(value: string): string | null {
  return Number.isNaN(Date.parse(value)) ? null : toDay(value);
}

/**
 * "Haunting history" events for one job, ascending by date:
 * the first date, earlier postings that count as reposts, and each recorded
 * change of the updated date. The company's open-job count change is not here.
 * It is the same for every job at the company, so it is stored once in stats.
 */
export function buildTimeline(
  job: ScoringJob,
  ctx: ScoringContext,
  /** Looks up the link for an earlier posting that is still open. */
  urlFor: (uid: string) => string | undefined = () => undefined,
): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  const first = firstDateOf(job, ctx);
  if (first.source === "first-seen") {
    events.push({
      date: first.date,
      kind: "first-seen",
      text: `First seen by Ghostlisted on ${formatDay(first.date)}. No publish date was available.`,
    });
  } else {
    events.push({
      date: first.date,
      kind: "first-published",
      text:
        job.ats === "ashby"
          ? `Listed as published on ${formatDay(first.date)}. Ashby's date can be a re-publish date.`
          : `First published on ${formatDay(first.date)}.`,
    });
  }

  for (const earlier of earlierPostings(job, ctx)) {
    const url = httpUrl(urlFor(earlier.uid));
    events.push({
      date: earlier.date,
      kind: "earlier-posting",
      text: `An earlier ${atsPrefix(earlier.uid)}posting first appeared on ${formatDay(earlier.date)} (${earlier.reason}).`,
      ...(url ? { url } : {}),
    });
  }

  // The first recorded updated date is a starting point, not a change.
  for (const value of ctx.entry.updatedAts.slice(1)) {
    const date = dayOrNull(value);
    if (date !== null) events.push({ date, kind: "updated", text: `Updated date changed to ${formatDay(date)}.` });
  }

  return events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.text.localeCompare(b.text),
  );
}
