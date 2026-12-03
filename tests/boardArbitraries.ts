import fc from "fast-check";
import { normalizeText } from "../collector/hash";
import { toSnapshotJob } from "../collector/snapshot";
import type { Job, SnapshotJob } from "../collector/types";
import type { ScoringHistory, ScoringHistoryEntry } from "../scoring/types";
import { shiftDay } from "./arbitraries";

/** Shared descriptions repeat across jobs, so content-based REPOST can fire. All are 40+ characters. */
export const SHARED_DESCRIPTIONS = [
  "We are hiring a generalist to join our growing team of builders and makers.",
  "Join our talent pool of builders and makers for future roles at the company.",
  "Own the sales pipeline for our enterprise customers across the whole region.",
];

const COMPANIES = ["Acme", "Beta", "Café Co", "Acme Labs"];
const TITLES = ["Engineer", "Designer", "Evergreen Engineer", "Talent Pool Designer"];
const LOCATIONS = ["Remote", "London", "New York, NY", ""];

export type BoardInput = {
  history: ScoringHistory;
  /** Snapshot jobs, as the collector stores them (no description text). */
  jobs: SnapshotJob[];
  today: string;
  /** The full jobs, with descriptions, for leak checks. Not passed to buildBoard. */
  fullJobs: Job[];
};

// Biased toward small offsets so jobs with no signals are common.
const arbOffset = fc.oneof(
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 30 }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 800 }) },
);

const arbJobSpec = fc.record({
  ats: fc.constantFrom<Job["ats"]>("greenhouse", "lever", "ashby"),
  company: fc.constantFrom(...COMPANIES),
  title: fc.constantFrom(...TITLES),
  location: fc.constantFrom(...LOCATIONS),
  sharedDescription: fc.option(fc.constantFrom(...SHARED_DESCRIPTIONS), { nil: null }),
  salt: fc.string({ minLength: 3, maxLength: 10 }),
  inHistory: fc.oneof(
    { weight: 5, arbitrary: fc.constant(true) },
    { weight: 1, arbitrary: fc.constant(false) },
  ),
  requisitionKey: fc.constantFrom<string | null>(null, "R1", "R2"),
  publishedOffset: fc.option(arbOffset, { nil: null }),
  seenOffset: arbOffset,
  updatedOffsets: fc.uniqueArray(fc.integer({ min: 0, max: 300 }), { maxLength: 5 }),
  stray: fc.boolean(),
});

const arbClosedSpec = fc.record({
  company: fc.constantFrom(...COMPANIES),
  title: fc.constantFrom(...TITLES),
  sharedIndex: fc.integer({ min: 0, max: SHARED_DESCRIPTIONS.length - 1 }),
  requisitionKey: fc.constantFrom<string | null>(null, "R1", "R2"),
  seenOffset: arbOffset,
  publishedOffset: fc.option(arbOffset, { nil: null }),
});

const arbCounts = fc.record({
  history: fc.array(fc.tuple(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 0, max: 60 })), { maxLength: 5 }),
  today: fc.option(fc.integer({ min: 0, max: 60 }), { nil: null }),
});

/**
 * A history plus a snapshot. Some snapshot jobs are missing from history
 * (they must never reach the board) and some history entries are closed jobs.
 * Descriptions are long, so any leak of one into the board is detectable.
 */
export const arbBoardInput: fc.Arbitrary<BoardInput> = fc
  .record({
    todayOffset: fc.integer({ min: 0, max: 2000 }),
    specs: fc.array(arbJobSpec, { maxLength: 12 }),
    closed: fc.array(arbClosedSpec, { maxLength: 4 }),
    counts: fc.record(Object.fromEntries(COMPANIES.map((c) => [c, arbCounts])) as Record<string, typeof arbCounts>),
  })
  .map(({ todayOffset, specs, closed, counts }): BoardInput => {
    const today = shiftDay("2022-01-01", todayOffset);
    const day = (offset: number) => shiftDay(today, -offset);

    const fullJobs: Job[] = specs.map((s, i) => ({
      uid: `${s.ats}:${s.company}:${i}`,
      company: s.company,
      ats: s.ats,
      title: s.title,
      location: s.location,
      url: `https://example.com/jobs/${i}`,
      descriptionText:
        s.sharedDescription ?? `Unique posting text ${s.salt} with padding long enough to detect any leak, job ${i}`,
      requisitionKey: s.requisitionKey,
      firstPublished: s.publishedOffset === null ? null : `${day(s.publishedOffset)}T09:00:00.000Z`,
      updatedAt: null,
      fetchedAt: `${today}T06:00:00.000Z`,
    }));

    const entries: Record<string, ScoringHistoryEntry> = {};
    specs.forEach((s, i) => {
      const full = fullJobs[i]!;
      if (!s.inHistory) return;
      entries[full.uid] = {
        firstSeen: day(s.seenOffset),
        lastSeen: today,
        updatedAts: s.updatedOffsets.map((n) => `${day(n)}T10:00:00Z`),
        descriptionHash: toSnapshotJob(full).descriptionHash,
        contentHashes: [`c${i}`],
        company: s.company,
        titleKey: normalizeText(s.title),
        requisitionKey: s.requisitionKey,
        firstPublished: s.publishedOffset === null ? null : day(s.publishedOffset),
      };
    });
    closed.forEach((c, k) => {
      entries[`closed:${c.company}:${k}`] = {
        firstSeen: day(c.seenOffset),
        lastSeen: day(c.seenOffset),
        updatedAts: [],
        descriptionHash: toSnapshotJob({
          ...fullJobs[0]!,
          descriptionText: SHARED_DESCRIPTIONS[c.sharedIndex]!,
        } as Job).descriptionHash,
        contentHashes: [`closed${k}`],
        company: c.company,
        titleKey: normalizeText(c.title),
        requisitionKey: c.requisitionKey,
        firstPublished: c.publishedOffset === null ? null : day(c.publishedOffset),
      };
    });

    const companyCounts: ScoringHistory["companyCounts"] = {};
    for (const company of COMPANIES) {
      const c = counts[company]!;
      const perDay: Record<string, number> = {};
      for (const [daysAgo, n] of c.history) perDay[day(daysAgo)] = n;
      if (c.today !== null) perDay[today] = c.today;
      companyCounts[company] = perDay;
    }

    const jobs = fullJobs.map((full, i) => {
      const slim = toSnapshotJob(full);
      // Some inputs carry a stray description field. The board must still drop it.
      return specs[i]!.stray ? ({ ...slim, descriptionText: full.descriptionText } as SnapshotJob) : slim;
    });

    return { history: { jobs: entries, companyCounts }, jobs, today, fullJobs };
  });

// ---- UI list logic ---------------------------------------------------------

import type { BoardJob, BoardState } from "../board/types";
import { slugify } from "../board/slug";
import type { Filters } from "../app/_lib/filters";

const UI_COMPANIES = ["Acme", "Beta Labs", "Café Co", "Stripe"];
const UI_TITLES = ["Backend Engineer", "Product Designer", "Senior Engineer", "Talent Community", "Data Analyst"];
const UI_LOCATIONS = ["Remote - US", "London, UK", "Remote - EU", "New York, NY", ""];

const stateOf = (score: number): BoardState => (score >= 60 ? "GHOST" : score >= 30 ? "FADING" : "ALIVE");

/** Board jobs for UI tests. Small pools make filter matches and sort ties common. */
export const arbBoardJobs: fc.Arbitrary<BoardJob[]> = fc
  .array(
    fc.record({
      company: fc.constantFrom(...UI_COMPANIES),
      title: fc.constantFrom(...UI_TITLES),
      location: fc.constantFrom(...UI_LOCATIONS),
      score: fc.integer({ min: 0, max: 100 }),
      dayOffset: fc.integer({ min: 0, max: 6 }),
    }),
    { maxLength: 30 },
  )
  .map((specs) =>
    specs.map(
      (s, i): BoardJob => ({
        uid: `lever:${s.company}:${i}`,
        company: s.company,
        companySlug: slugify(s.company),
        ats: "lever",
        title: s.title,
        location: s.location,
        url: `https://example.com/jobs/${i}`,
        score: s.score,
        state: stateOf(s.score),
        signals: [],
        firstDate: shiftDay("2025-01-01", s.dayOffset),
        firstDateSource: "published",
        explanation: "",
        timeline: [],
      }),
    ),
  );

export const arbFilters: fc.Arbitrary<Filters> = fc.record({
  text: fc.oneof(
    fc.constantFrom("", "engineer", "ENGINEER acme", "  designer  ", "stripe data", "nothing-matches"),
    fc.string({ maxLength: 6 }),
  ),
  company: fc.constantFrom("", "acme", "beta-labs", "cafe-co", "stripe", "nobody"),
  states: fc.subarray<BoardState>(["ALIVE", "FADING", "GHOST"]),
  location: fc.constantFrom("", "remote", "  LONDON ", "us", "xyz"),
});
