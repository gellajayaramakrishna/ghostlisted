import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildBoard } from "../board/buildBoard";
import { BOARD_JOB_FIELDS } from "../board/types";
import { NUM_RUNS } from "./arbitraries";
import { arbBoardInput } from "./boardArbitraries";

const opts = { numRuns: NUM_RUNS };
const build = (input: { history: Parameters<typeof buildBoard>[0]["history"]; jobs: Parameters<typeof buildBoard>[0]["jobs"]; today: string }) =>
  buildBoard({ history: input.history, jobs: input.jobs, today: input.today });

describe("board properties", () => {
  // Requirement 8.1
  it("never contains a job that is not in history and in the snapshot", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const { board, skipped } = build(input);
        const snapshotUids = new Set(input.jobs.map((j) => j.uid));
        for (const job of board.jobs) {
          expect(input.history.jobs[job.uid]).toBeDefined();
          expect(snapshotUids.has(job.uid)).toBe(true);
        }
        const expected = input.jobs.filter((j) => input.history.jobs[j.uid] !== undefined).length;
        expect(board.jobs).toHaveLength(expected);
        expect(skipped).toBe(input.jobs.length - expected);
        expect(new Set(board.jobs.map((j) => j.uid)).size).toBe(board.jobs.length);
      }),
      opts,
    );
  });

  // Requirement 8.2
  it("gives every card an integer score from 0 to 100 and a state that matches the thresholds", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        for (const job of build(input).board.jobs) {
          expect(Number.isInteger(job.score)).toBe(true);
          expect(job.score).toBeGreaterThanOrEqual(0);
          expect(job.score).toBeLessThanOrEqual(100);
          expect(job.state).toBe(job.score >= 60 ? "GHOST" : job.score >= 30 ? "FADING" : "ALIVE");
          const sum = job.signals.reduce((total, s) => total + s.points, 0);
          expect(job.score).toBe(Math.min(100, sum));
          // A score above 0 always has evidence to show (7.7).
          if (job.score > 0) expect(job.signals.every((s) => s.evidence.trim().length > 0)).toBe(true);
          expect(job.score > 0).toBe(job.signals.length > 0);
        }
      }),
      opts,
    );
  });

  // Requirement 8.3
  it("contains no description text and exactly the board fields", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const result = build(input);
        const json = JSON.stringify(result);
        expect(json).not.toContain("descriptionText");
        for (const full of input.fullJobs) {
          expect(full.descriptionText.length).toBeGreaterThanOrEqual(40);
          expect(json).not.toContain(full.descriptionText);
        }
        const expected = [...BOARD_JOB_FIELDS].sort();
        for (const job of result.board.jobs) expect(Object.keys(job).sort()).toEqual(expected);
      }),
      opts,
    );
  });

  // Requirement 8.4
  it("has state totals that add up to the job count, per company and overall", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const { board, stats } = build(input);
        const t = stats.totals;
        expect(t.jobs).toBe(board.jobs.length);
        expect(t.alive + t.fading + t.ghost).toBe(t.jobs);
        expect(t.withSignals).toBe(board.jobs.filter((j) => j.signals.length > 0).length);
        expect(stats.companies.reduce((n, c) => n + c.jobs, 0)).toBe(t.jobs);
        for (const c of stats.companies) {
          expect(c.alive + c.fading + c.ghost).toBe(c.jobs);
          expect(c.jobs).toBe(board.jobs.filter((j) => j.companySlug === c.slug).length);
        }
        expect(new Set(stats.companies.map((c) => c.slug)).size).toBe(stats.companies.length);
        for (const job of board.jobs) expect(stats.companies.some((c) => c.slug === job.companySlug)).toBe(true);
      }),
      opts,
    );
  });

  // Polish item 1: evidence, explanation and timeline text never show raw uids.
  it("never shows a raw uid in evidence, explanation or timeline text", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const uids = [...Object.keys(input.history.jobs), ...input.jobs.map((j) => j.uid)];
        for (const job of build(input).board.jobs) {
          const texts = [job.explanation, ...job.signals.map((s) => s.evidence), ...job.timeline.map((e) => e.text)];
          for (const text of texts) {
            for (const uid of uids) expect(text).not.toContain(uid);
            expect(text).not.toMatch(/\b(greenhouse|lever|ashby|closed):\S/i);
          }
        }
      }),
      opts,
    );
  });

  // Requirement 8.5
  it("gives identical output for identical input, whatever the snapshot order", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const first = JSON.stringify(build(input));
        expect(JSON.stringify(build(input))).toBe(first);
        expect(JSON.stringify(build({ ...input, jobs: [...input.jobs].reverse() }))).toBe(first);
      }),
      opts,
    );
  });
});
