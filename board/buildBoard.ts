import { toScoringJob } from "../collector/snapshotJob";
import type { SnapshotJob } from "../collector/types";
import { scoreJob } from "../scoring/score";
import { companyCountChange } from "../scoring/signals/shrinking";
import type { ScoringHistory } from "../scoring/types";
import { companyDisplayName } from "./displayName";
import { uniqueSlugs } from "./slug";
import { buildTimeline, firstDateOf } from "./timeline";
import type { Board, BoardJob, CompanyStats, Stats } from "./types";

export type BuildInput = {
  history: ScoringHistory;
  /** The latest snapshot's jobs. */
  jobs: readonly SnapshotJob[];
  /** The snapshot date, YYYY-MM-DD. */
  today: string;
  /** Optional companies.json entries, for display names. Keys, slugs and history still use `name`. */
  companies?: readonly { name: string; displayName?: string | undefined }[];
};

export type BuildResult = {
  board: Board;
  stats: Stats;
  /** Snapshot jobs left out: no history entry, or a repeated uid. */
  skipped: number;
};

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Score every snapshot job that has a history entry and shape the result for the
 * website. Pure: no I/O, no clock, no description text.
 *
 * Fields are copied by name from a whitelist. A job object is never spread, so
 * nothing outside `BoardJob` can reach the output, even if the input has stray fields.
 */
export function buildBoard({ history, jobs, today, companies: listed = [] }: BuildInput): BuildResult {
  const seen = new Set<string>();
  const accepted: { job: SnapshotJob; ats: SnapshotJob["ats"] }[] = [];
  let skipped = 0;
  for (const job of jobs) {
    if (seen.has(job.uid) || history.jobs[job.uid] === undefined) {
      skipped++;
      continue;
    }
    seen.add(job.uid);
    accepted.push({ job, ats: job.ats });
  }

  // Slugs: one per company, assigned in a stable order so they never change between builds.
  const companyAts = new Map<string, SnapshotJob["ats"]>();
  for (const { job } of [...accepted].sort((a, b) => byText(a.job.uid, b.job.uid))) {
    if (!companyAts.has(job.company)) companyAts.set(job.company, job.ats);
  }
  const companies = [...companyAts.entries()]
    .map(([name, ats]) => ({ name, ats }))
    .sort((a, b) => byText(a.name, b.name));
  const slugs = uniqueSlugs(companies);
  const slugByCompany = new Map(companies.map((c, i) => [c.name, slugs[i]!]));

  const shownByName = new Map(listed.map((c) => [c.name, companyDisplayName(c)]));
  const shown = (name: string) => shownByName.get(name) ?? name;

  // An earlier posting that is still open can be linked from the timeline.
  const urlByUid = new Map(accepted.map(({ job }) => [job.uid, job.url]));
  const urlFor = (uid: string) => urlByUid.get(uid);

  const boardJobs: BoardJob[] = accepted.map(({ job }) => {
    const entry = history.jobs[job.uid]!;
    const scoringJob = toScoringJob(job);
    const ctx = { today, entry, history, descriptionHash: entry.descriptionHash };
    const result = scoreJob(scoringJob, ctx);
    const first = firstDateOf(scoringJob, ctx);

    return {
      uid: job.uid,
      company: shown(job.company),
      companySlug: slugByCompany.get(job.company)!,
      ats: job.ats,
      title: job.title,
      location: job.location,
      url: job.url,
      score: result.score,
      state: result.state,
      signals: result.signals
        .filter((s) => s.fired)
        .map((s) => ({ id: s.id, points: s.points, evidence: s.evidence })),
      firstDate: first.date,
      firstDateSource: first.source,
      explanation: result.explanation,
      timeline: buildTimeline(scoringJob, ctx, urlFor),
    };
  });
  boardJobs.sort((a, b) => byText(a.uid, b.uid));

  const companyStats: CompanyStats[] = companies.map(({ name, ats }, i) => {
    const mine = boardJobs.filter((j) => j.company === name);
    return {
      name: shown(name),
      slug: slugs[i]!,
      ats,
      jobs: mine.length,
      alive: mine.filter((j) => j.state === "ALIVE").length,
      fading: mine.filter((j) => j.state === "FADING").length,
      ghost: mine.filter((j) => j.state === "GHOST").length,
      countChange: companyCountChange(history.companyCounts[name] ?? {}, today),
    };
  });

  const stats: Stats = {
    generatedFor: today,
    totals: {
      jobs: boardJobs.length,
      alive: boardJobs.filter((j) => j.state === "ALIVE").length,
      fading: boardJobs.filter((j) => j.state === "FADING").length,
      ghost: boardJobs.filter((j) => j.state === "GHOST").length,
      withSignals: boardJobs.filter((j) => j.score > 0).length,
    },
    companies: companyStats,
  };

  return { board: { generatedFor: today, jobs: boardJobs }, stats, skipped };
}
