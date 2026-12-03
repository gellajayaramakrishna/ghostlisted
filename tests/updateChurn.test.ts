import { describe, it, expect } from "vitest";
import { updateChurnSignal } from "../scoring/signals/updateChurn";
import { makeCtx, makeEntry, makeJob } from "./fixtures";

const D = ["2025-01-01", "2025-02-01", "2025-03-01", "2025-04-01"];

function run(updatedAts: string[], contentHashes: string[]) {
  const ctx = makeCtx({ entry: makeEntry({ updatedAts, contentHashes }) });
  return updateChurnSignal(makeJob(), ctx);
}

describe("UPDATE_CHURN signal", () => {
  it("fires at 3 changes (4 distinct values) with unchanged content", () => {
    const s = run(D, ["c1"]);
    expect(s.fired).toBe(true);
    expect(s.points).toBe(10);
    expect(s.id).toBe("UPDATE_CHURN");
    expect(s.evidence).toContain("changed 3 times");
    expect(s.evidence).toContain("1 Apr 2025");
    expect(s.evidence).toContain("1 Jan 2025, 1 Feb 2025, 1 Mar 2025, 1 Apr 2025");
  });

  it("fires at more than 3 changes", () => {
    expect(run([...D, "2025-05-01"], ["c1"]).fired).toBe(true);
  });

  it("does not fire at 2 changes", () => {
    const s = run(D.slice(0, 3), ["c1"]);
    expect(s.fired).toBe(false);
    expect(s.points).toBe(0);
    expect(s.evidence).toContain("changed 2 times");
  });

  it("does not fire when the content changed", () => {
    const s = run(D, ["c1", "c2"]);
    expect(s.fired).toBe(false);
    expect(s.evidence).toContain("title or description has changed");
  });

  it("does not fire when there is no updatedAt data", () => {
    const s = run([], ["c1"]);
    expect(s.fired).toBe(false);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("does not fire when no content versions are recorded", () => {
    const s = run(D, []);
    expect(s.fired).toBe(false);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("never uses accusatory wording", () => {
    for (const s of [run(D, ["c1"]), run(D, ["c1", "c2"]), run([], ["c1"])]) {
      expect(s.evidence).not.toMatch(/fake|scam|lying|fraud/i);
    }
  });
});
