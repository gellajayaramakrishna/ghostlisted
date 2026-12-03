import type { ScoringContext, ScoringJob, Signal } from "../types";
import { addDays } from "../date";
import { formatDay } from "../format";

const POINTS = 10;
const BASELINE_DAYS = 14;

export type CountChange = { fromDate: string; fromCount: number; toDate: string; toCount: number };

/**
 * A company's open-job count today versus its baseline: the latest recorded day
 * on or before 14 days ago, or the earliest recorded day if none is that old.
 * Null when there is no count for today, or no earlier day to compare with.
 */
export function companyCountChange(counts: Record<string, number>, today: string): CountChange | null {
  const current = counts[today];
  if (current === undefined) return null;

  const days = Object.keys(counts).sort();
  const target = addDays(today, -BASELINE_DAYS);
  const onOrBefore = days.filter((d) => d <= target);
  const baselineDay = onOrBefore.length > 0 ? onOrBefore[onOrBefore.length - 1]! : days[0]!;
  if (baselineDay >= today) return null;

  return { fromDate: baselineDay, fromCount: counts[baselineDay]!, toDate: today, toCount: current };
}

function notFired(evidence: string): Signal {
  return { id: "SHRINKING", fired: false, points: 0, evidence };
}

/**
 * SHRINKING COMPANY: the company's open-job total dropped 30% or more versus
 * its baseline (see `companyCountChange`). The job is in today's data, so it is still open.
 */
export function shrinkingSignal(job: ScoringJob, ctx: ScoringContext): Signal {
  const counts = ctx.history.companyCounts[job.company] ?? {};
  const current = counts[ctx.today];
  if (current === undefined) {
    return notFired(`No open-job count was recorded for ${job.company} on ${formatDay(ctx.today)}.`);
  }

  const change = companyCountChange(counts, ctx.today);
  if (change === null) {
    return notFired(
      `Only one day of open-job counts exists for ${job.company} (${current} on ${formatDay(ctx.today)}).`,
    );
  }

  const { fromDate: baselineDay, fromCount: baseline } = change;
  if (baseline <= 0) {
    return notFired(`${job.company} had 0 open jobs on ${formatDay(baselineDay)}, so no change can be measured.`);
  }

  // Dropped 30% or more  <=>  current <= 70% of baseline.
  const fired = current * 10 <= baseline * 7;
  const percent = Math.floor((Math.abs(baseline - current) * 100) / baseline);
  const text =
    current < baseline ? `${percent}% fewer` : current > baseline ? `${percent}% more` : "no change";

  return {
    id: "SHRINKING",
    fired,
    points: fired ? POINTS : 0,
    evidence: `Open jobs at ${job.company}: ${baseline} on ${formatDay(baselineDay)}, ${current} on ${formatDay(ctx.today)} (${text}).`,
  };
}
