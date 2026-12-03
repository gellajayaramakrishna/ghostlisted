import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { scoreJob } from "../scoring/score";
import type { ScoringHistoryEntry, ScoringJob } from "../scoring/types";
import { NUM_RUNS, shiftDay } from "./arbitraries";
import { makeEntry, makeJob } from "./fixtures";

type Posting = { job: ScoringJob; entry: ScoringHistoryEntry };

function posting(
  uid: string,
  key: string,
  firstDate: string,
  viaPublished: boolean,
  lag: number,
  hash: string,
): Posting {
  // Either firstPublished carries the first date, or it is null and firstSeen does.
  const firstPublished = viaPublished ? firstDate : null;
  const firstSeen = viaPublished ? shiftDay(firstDate, lag) : firstDate;
  return {
    job: makeJob({ uid, requisitionKey: key, firstPublished }),
    entry: makeEntry({
      requisitionKey: key,
      firstPublished,
      firstSeen,
      descriptionHash: hash,
    }),
  };
}

describe("REPOST property", () => {
  // Requirement 6.7
  it("does not fire for two postings with the same requisitionKey first dated less than 14 days apart", () => {
    fc.assert(
      fc.property(
        fc.record({
          baseOffset: fc.integer({ min: 0, max: 1000 }),
          delta: fc.integer({ min: -13, max: 13 }),
          key: fc.constantFrom("R1", "R2"),
          viaPublishedA: fc.boolean(),
          viaPublishedB: fc.boolean(),
          lagA: fc.integer({ min: 0, max: 30 }),
          lagB: fc.integer({ min: 0, max: 30 }),
          sameContent: fc.boolean(),
          todayExtra: fc.integer({ min: 0, max: 400 }),
        }),
        (r) => {
          const dateA = shiftDay("2023-01-01", r.baseOffset);
          const dateB = shiftDay(dateA, r.delta);
          const today = shiftDay(dateA > dateB ? dateA : dateB, 30 + r.todayExtra);
          const hashB = r.sameContent ? "same" : "different";

          const a = posting("uid-a", r.key, dateA, r.viaPublishedA, r.lagA, "same");
          const b = posting("uid-b", r.key, dateB, r.viaPublishedB, r.lagB, hashB);
          const history = {
            jobs: { "uid-a": a.entry, "uid-b": b.entry },
            companyCounts: {},
          };

          for (const p of [a, b]) {
            const result = scoreJob(p.job, {
              today,
              entry: p.entry,
              history,
              descriptionHash: p.entry.descriptionHash,
            });
            const repost = result.signals.find((s) => s.id === "REPOST")!;
            expect(repost.fired).toBe(false);
          }
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
