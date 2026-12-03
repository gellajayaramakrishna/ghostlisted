import fc from "fast-check";
import type {
  ScoringContext,
  ScoringHistoryEntry,
  ScoringJob,
  Signal,
} from "../scoring/types";

/** Every property test runs at least this many cases. */
export const NUM_RUNS = 300;

/** Shift a YYYY-MM-DD day by `delta` days. Independent of scoring/date.ts. */
export function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

// ---- Signals --------------------------------------------------------------

export const arbSignal: fc.Arbitrary<Signal> = fc.record({
  id: fc.constantFrom("AGE", "REPOST", "EVERGREEN", "SHRINKING", "UPDATE_CHURN"),
  fired: fc.boolean(),
  points: fc.integer({ min: 0, max: 60 }),
  evidence: fc.string({ minLength: 1 }),
});

export const arbFiredSignal: fc.Arbitrary<Signal> = arbSignal.map((s) => ({ ...s, fired: true }));

export const arbUnfiredSignal: fc.Arbitrary<Signal> = arbSignal.map((s) => ({
  ...s,
  fired: false,
}));

export const arbSignals: fc.Arbitrary<Signal[]> = fc.array(arbSignal, { maxLength: 8 });

// ---- Jobs with history ----------------------------------------------------

export type ScoringInput = { job: ScoringJob; ctx: ScoringContext };

const COMPANIES = ["Acme", "Beta"];
const TITLES = ["Engineer", "Designer", "Evergreen Engineer", "Talent Pool Designer"];
const TITLE_KEYS = ["engineer", "designer"];
const DESCRIPTIONS = [
  "Build things.",
  "Join our talent community.",
  "We keep a candidate pipeline for the sales pipeline.",
];
const HASHES = ["h1", "h2"];

// Biased toward small offsets so quiet (no signal) jobs are common.
const arbOffset = fc.oneof(
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 30 }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 800 }) },
);

const arbToday = fc.integer({ min: 0, max: 2000 }).map((n) => shiftDay("2022-01-01", n));

/** A job, its history entry and the surrounding history, all consistent. */
export const arbScoringInput: fc.Arbitrary<ScoringInput> = arbToday.chain((today) =>
  fc
    .record({
      company: fc.constantFrom(...COMPANIES),
      ats: fc.constantFrom<ScoringJob["ats"]>("greenhouse", "lever", "ashby"),
      title: fc.constantFrom(...TITLES),
      descriptionText: fc.constantFrom(...DESCRIPTIONS),
      titleKey: fc.constantFrom(...TITLE_KEYS),
      descriptionHash: fc.constantFrom(...HASHES),
      requisitionKey: fc.constantFrom<string | null>(null, "R1", "R2"),
      firstPublishedOffset: fc.option(arbOffset, { nil: null }),
      firstSeenOffset: arbOffset,
      updatedAtOffsets: fc.uniqueArray(fc.integer({ min: 0, max: 300 }), { maxLength: 6 }),
      contentHashes: fc.uniqueArray(fc.constantFrom("c1", "c2"), { maxLength: 2 }),
      others: fc.array(
        fc.record({
          company: fc.constantFrom(...COMPANIES),
          titleKey: fc.constantFrom(...TITLE_KEYS),
          descriptionHash: fc.constantFrom(...HASHES),
          requisitionKey: fc.constantFrom<string | null>(null, "R1", "R2"),
          firstSeenOffset: arbOffset,
          firstPublishedOffset: fc.option(arbOffset, { nil: null }),
        }),
        { maxLength: 5 },
      ),
      counts: fc.array(
        fc.tuple(fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 200 })),
        { maxLength: 6 },
      ),
      todayCount: fc.option(fc.integer({ min: 0, max: 200 }), { nil: null }),
    })
    .map((r): ScoringInput => {
      const firstPublished =
        r.firstPublishedOffset === null ? null : shiftDay(today, -r.firstPublishedOffset);

      const entry: ScoringHistoryEntry = {
        firstSeen: shiftDay(today, -r.firstSeenOffset),
        lastSeen: today,
        updatedAts: r.updatedAtOffsets.map((n) => shiftDay(today, -n)),
        descriptionHash: r.descriptionHash,
        contentHashes: r.contentHashes,
        company: r.company,
        titleKey: r.titleKey,
        requisitionKey: r.requisitionKey,
        firstPublished,
      };

      const jobs: Record<string, ScoringHistoryEntry> = {};
      r.others.forEach((o, i) => {
        jobs[`other-${i}`] = {
          firstSeen: shiftDay(today, -o.firstSeenOffset),
          lastSeen: today,
          updatedAts: [],
          descriptionHash: o.descriptionHash,
          contentHashes: [],
          company: o.company,
          titleKey: o.titleKey,
          requisitionKey: o.requisitionKey,
          firstPublished:
            o.firstPublishedOffset === null ? null : shiftDay(today, -o.firstPublishedOffset),
        };
      });

      const companyCounts: Record<string, number> = {};
      for (const [daysAgo, count] of r.counts) companyCounts[shiftDay(today, -daysAgo)] = count;
      if (r.todayCount !== null) companyCounts[today] = r.todayCount;

      const job: ScoringJob = {
        uid: "self",
        company: r.company,
        ats: r.ats,
        title: r.title,
        url: "https://example.com/jobs/self",
        descriptionText: r.descriptionText,
        requisitionKey: r.requisitionKey,
        firstPublished,
        updatedAt: null,
      };

      return {
        job,
        ctx: {
          today,
          entry,
          history: { jobs, companyCounts: { [r.company]: companyCounts } },
          descriptionHash: r.descriptionHash,
        },
      };
    }),
);

/** Move the job's first date (firstPublished, else firstSeen) back by `days`. */
export function makeOlder(input: ScoringInput, days: number): ScoringInput {
  const { job, ctx } = input;
  if (job.firstPublished !== null) {
    const firstPublished = shiftDay(job.firstPublished, -days);
    return {
      job: { ...job, firstPublished },
      ctx: { ...ctx, entry: { ...ctx.entry, firstPublished } },
    };
  }
  return {
    job,
    ctx: { ...ctx, entry: { ...ctx.entry, firstSeen: shiftDay(ctx.entry.firstSeen, -days) } },
  };
}
