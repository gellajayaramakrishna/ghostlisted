import type { CountChange, TimelineEvent } from "../../board/types";
import { formatDay } from "../../scoring/format";

/** A timeline row as shown: a job's own events plus the company's count change. */
export type DisplayEvent = {
  date: string;
  kind: TimelineEvent["kind"] | "company-count";
  text: string;
  url?: string;
};

function deltaText(from: number, to: number): string {
  if (to === from) return "no change";
  if (from === 0) return "up from 0";
  const percent = Math.floor((Math.abs(from - to) * 100) / from);
  return to < from ? `${percent}% fewer` : `${percent}% more`;
}

/** "Open jobs at Acme: 100 on 1 May 2025, 70 on 1 Jun 2025 (30% fewer)." */
export function countChangeText(company: string, change: CountChange): string {
  return `Open jobs at ${company}: ${change.fromCount} on ${formatDay(change.fromDate)}, ${change.toCount} on ${formatDay(change.toDate)} (${deltaText(change.fromCount, change.toCount)}).`;
}

const RANK: Record<DisplayEvent["kind"], number> = {
  "first-published": 0,
  "first-seen": 0,
  "earlier-posting": 1,
  updated: 2,
  "company-count": 3,
};

/**
 * Add the company's open-job count change to a job's timeline (requirement 3.2).
 * The change is stored once per company in stats, not per job. Result is ascending by date.
 */
export function withCompanyCount(
  events: readonly TimelineEvent[],
  company: string,
  change: CountChange | null,
): DisplayEvent[] {
  const all: DisplayEvent[] = [...events];
  if (change !== null) all.push({ date: change.toDate, kind: "company-count", text: countChangeText(company, change) });
  return all.sort((a, b) => a.date.localeCompare(b.date) || RANK[a.kind] - RANK[b.kind]);
}
