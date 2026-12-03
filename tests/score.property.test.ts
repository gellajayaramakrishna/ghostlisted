import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { combine, scoreJob } from "../scoring/score";
import {
  NUM_RUNS,
  arbFiredSignal,
  arbScoringInput,
  arbSignals,
  arbUnfiredSignal,
  makeOlder,
} from "./arbitraries";

const opts = { numRuns: NUM_RUNS };

describe("score properties", () => {
  // Requirement 6.1
  it("score is always an integer from 0 to 100", () => {
    fc.assert(
      fc.property(arbScoringInput, ({ job, ctx }) => {
        const { score } = scoreJob(job, ctx);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }),
      opts,
    );
    fc.assert(
      fc.property(arbSignals, (signals) => {
        const { score } = combine(signals);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }),
      opts,
    );
  });

  // Requirement 6.2
  // Requirement 4.2 contradicts a literal reading of 6.2. Moving a job's first
  // date earlier can bring another posting's first date under 14 days away.
  // REPOST then stops firing (that posting is now a multi-location copy) and the
  // score drops by 25. So this checks 6.2 in two parts:
  //   1. every signal except REPOST never loses points when the job gets older;
  //   2. the total score never drops unless REPOST stopped firing.
  it("making a job older never lowers its score (except through REPOST, per 4.2)", () => {
    const firedPointsExcludingRepost = (signals: { id: string; fired: boolean; points: number }[]) =>
      signals.reduce((t, s) => (s.fired && s.id !== "REPOST" ? t + s.points : t), 0);

    fc.assert(
      fc.property(arbScoringInput, fc.integer({ min: 0, max: 400 }), (input, days) => {
        const before = scoreJob(input.job, input.ctx);
        const older = makeOlder(input, days);
        const after = scoreJob(older.job, older.ctx);

        expect(firedPointsExcludingRepost(after.signals)).toBeGreaterThanOrEqual(
          firedPointsExcludingRepost(before.signals),
        );

        const repostBefore = before.signals.find((s) => s.id === "REPOST")!.fired;
        const repostAfter = after.signals.find((s) => s.id === "REPOST")!.fired;
        if (repostBefore && !repostAfter) return;
        expect(after.score).toBeGreaterThanOrEqual(before.score);
      }),
      opts,
    );
  });

  // Requirement 6.3
  it("firing an extra signal never lowers the score", () => {
    fc.assert(
      fc.property(arbSignals, arbFiredSignal, (signals, extra) => {
        const before = combine(signals).score;
        expect(combine([...signals, extra]).score).toBeGreaterThanOrEqual(before);
      }),
      opts,
    );
    fc.assert(
      fc.property(arbSignals, arbUnfiredSignal, (signals, extra) => {
        const before = combine([...signals, extra]).score;
        const flipped = combine([...signals, { ...extra, fired: true }]).score;
        expect(flipped).toBeGreaterThanOrEqual(before);
      }),
      opts,
    );
  });

  // Requirement 6.4
  it("every fired signal has a non-empty evidence string", () => {
    fc.assert(
      fc.property(arbScoringInput, ({ job, ctx }) => {
        const result = scoreJob(job, ctx);
        for (const s of result.signals) {
          if (s.fired) expect(s.evidence.trim().length).toBeGreaterThan(0);
        }
      }),
      opts,
    );
  });

  // Requirement 6.5
  it("a job with no fired signals is ALIVE with score 0", () => {
    let quietCases = 0;
    fc.assert(
      fc.property(arbScoringInput, ({ job, ctx }) => {
        const result = scoreJob(job, ctx);
        if (result.signals.some((s) => s.fired)) return;
        quietCases++;
        expect(result.score).toBe(0);
        expect(result.state).toBe("ALIVE");
      }),
      opts,
    );
    // Guard against the property passing without checking anything.
    expect(quietCases).toBeGreaterThan(0);

    fc.assert(
      fc.property(fc.array(arbUnfiredSignal, { maxLength: 8 }), (signals) => {
        expect(combine(signals)).toEqual({ score: 0, state: "ALIVE" });
      }),
      opts,
    );
  });
});
