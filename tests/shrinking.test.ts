import { describe, it, expect } from "vitest";
import { shrinkingSignal } from "../scoring/signals/shrinking";
import { makeCtx, makeJob } from "./fixtures";

const TODAY = "2025-06-15";

function run(counts: Record<string, number>, company = "Acme") {
  const ctx = makeCtx({ today: TODAY, history: { companyCounts: { [company]: counts } } });
  return shrinkingSignal(makeJob({ company }), ctx);
}

describe("SHRINKING signal", () => {
  it("fires at exactly a 30% drop", () => {
    const s = run({ "2025-06-01": 100, [TODAY]: 70 });
    expect(s.fired).toBe(true);
    expect(s.points).toBe(10);
    expect(s.id).toBe("SHRINKING");
    expect(s.evidence).toContain("100 on 1 Jun 2025");
    expect(s.evidence).toContain("70 on 15 Jun 2025");
  });

  it("does not fire at a 29% drop", () => {
    const s = run({ "2025-06-01": 100, [TODAY]: 71 });
    expect(s.fired).toBe(false);
    expect(s.points).toBe(0);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("does not fire when the count grew", () => {
    const s = run({ "2025-06-01": 100, [TODAY]: 150 });
    expect(s.fired).toBe(false);
    expect(s.evidence).toContain("50% more");
  });

  it("uses the latest day on or before 14 days ago as the baseline", () => {
    // Baseline is 2025-06-01 (50), not 2025-05-20 (100). 40 vs 50 is only 20% down.
    const s = run({ "2025-05-20": 100, "2025-06-01": 50, "2025-06-10": 45, [TODAY]: 40 });
    expect(s.fired).toBe(false);
    expect(s.evidence).toContain("50 on 1 Jun 2025");
  });

  it("falls back to the earliest day when none is 14 days old", () => {
    const s = run({ "2025-06-10": 100, [TODAY]: 60 });
    expect(s.fired).toBe(true);
    expect(s.evidence).toContain("100 on 10 Jun 2025");
  });

  it("does not fire with only one day of counts", () => {
    const s = run({ [TODAY]: 50 });
    expect(s.fired).toBe(false);
    expect(s.evidence).toContain("Only one day");
  });

  it("does not fire when today has no count", () => {
    const s = run({ "2025-06-01": 100 });
    expect(s.fired).toBe(false);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("does not fire when the baseline is 0", () => {
    const s = run({ "2025-06-01": 0, [TODAY]: 0 });
    expect(s.fired).toBe(false);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("ignores other companies' counts", () => {
    const ctx = makeCtx({
      today: TODAY,
      history: {
        companyCounts: {
          Acme: { "2025-06-01": 100, [TODAY]: 100 },
          Other: { "2025-06-01": 100, [TODAY]: 10 },
        },
      },
    });
    expect(shrinkingSignal(makeJob({ company: "Acme" }), ctx).fired).toBe(false);
  });

  it("does not fire for a company with no counts", () => {
    const ctx = makeCtx({ today: TODAY });
    const s = shrinkingSignal(makeJob(), ctx);
    expect(s.fired).toBe(false);
    expect(s.evidence.length).toBeGreaterThan(0);
  });
});
