import { describe, it, expect } from "vitest";
import { combine, scoreJob } from "../scoring/score";
import { explain } from "../scoring/explain";
import type { Signal } from "../scoring/types";
import { TODAY, makeCtx, makeEntry, makeJob } from "./fixtures";

const fired = (points: number, evidence = "evidence"): Signal => ({
  id: "X",
  fired: true,
  points,
  evidence,
});
const quiet = (points = 0): Signal => ({ id: "Y", fired: false, points, evidence: "none" });

describe("combine", () => {
  it.each([
    [0, 0, "ALIVE"],
    [29, 29, "ALIVE"],
    [30, 30, "FADING"],
    [59, 59, "FADING"],
    [60, 60, "GHOST"],
    [100, 100, "GHOST"],
  ])("%i points gives score %i and state %s", (points, score, state) => {
    expect(combine([fired(points)])).toEqual({ score, state });
  });

  it("caps the score at 100", () => {
    expect(combine([fired(45), fired(25), fired(15), fired(10), fired(10)])).toEqual({
      score: 100,
      state: "GHOST",
    });
    expect(combine([fired(250)]).score).toBe(100);
  });

  it("sums several fired signals", () => {
    expect(combine([fired(15), fired(15)])).toEqual({ score: 30, state: "FADING" });
  });

  it("ignores points on signals that did not fire", () => {
    expect(combine([quiet(40), fired(10)])).toEqual({ score: 10, state: "ALIVE" });
  });

  it("gives 0 and ALIVE for no signals", () => {
    expect(combine([])).toEqual({ score: 0, state: "ALIVE" });
  });
});

describe("explain", () => {
  it("includes the evidence of every fired signal", () => {
    const text = explain([fired(15, "first evidence"), quiet(), fired(10, "second evidence")]);
    expect(text).toContain("first evidence");
    expect(text).toContain("second evidence");
    expect(text).toContain("2 stale signals found");
  });

  it("leaves out signals that did not fire", () => {
    expect(explain([fired(15, "shown"), quiet()])).not.toContain("none");
  });

  it("uses the singular for one signal", () => {
    expect(explain([fired(15)])).toContain("1 stale signal found");
  });

  it("says no stale signals were found when none fired", () => {
    expect(explain([quiet()])).toBe("No stale signals were found in the available data.");
  });
});

describe("scoreJob", () => {
  it("scores a job where every signal fires at 100 (GHOST) and explains it", () => {
    const job = makeJob({
      uid: "greenhouse:acme:2",
      title: "Evergreen Engineer",
      requisitionKey: "R1",
      firstPublished: "2024-01-01",
    });
    const ctx = makeCtx({
      entry: makeEntry({
        requisitionKey: "R1",
        firstPublished: "2024-01-01",
        updatedAts: ["2025-01-01", "2025-02-01", "2025-03-01", "2025-04-01"],
        contentHashes: ["c1"],
      }),
      history: {
        jobs: {
          "greenhouse:acme:1": makeEntry({ requisitionKey: "R1", firstPublished: "2023-01-01" }),
        },
        companyCounts: { Acme: { "2025-05-01": 100, [TODAY]: 50 } },
      },
    });

    const result = scoreJob(job, ctx);

    expect(result.uid).toBe("greenhouse:acme:2");
    expect(result.signals.map((s) => [s.id, s.fired])).toEqual([
      ["AGE", true],
      ["REPOST", true],
      ["EVERGREEN", true],
      ["SHRINKING", true],
      ["UPDATE_CHURN", true],
    ]);
    // 45 + 25 + 15 + 10 + 10 = 105, capped.
    expect(result.score).toBe(100);
    expect(result.state).toBe("GHOST");
    for (const s of result.signals) expect(result.explanation).toContain(s.evidence);
    expect(result.explanation).not.toMatch(/fake|scam|lying|fraud/i);
  });

  it("scores a job with no stale signals at 0 (ALIVE)", () => {
    const result = scoreJob(makeJob(), makeCtx());
    expect(result.score).toBe(0);
    expect(result.state).toBe("ALIVE");
    expect(result.signals).toHaveLength(5);
    expect(result.signals.every((s) => !s.fired)).toBe(true);
    expect(result.explanation).toBe("No stale signals were found in the available data.");
  });

  it("scores an old job alone as FADING", () => {
    const job = makeJob({ firstPublished: "2024-01-01" });
    const result = scoreJob(job, makeCtx());
    expect(result.score).toBe(45);
    expect(result.state).toBe("FADING");
  });
});
