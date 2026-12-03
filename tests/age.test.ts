import { describe, it, expect } from "vitest";
import { ageSignal } from "../scoring/signals/age";
import { TODAY, daysBefore, makeCtx, makeEntry, makeJob } from "./fixtures";

function ageOf(days: number, ats: "greenhouse" | "ashby" = "greenhouse") {
  const job = makeJob({ ats, firstPublished: daysBefore(TODAY, days) });
  return ageSignal(job, makeCtx());
}

describe("AGE signal", () => {
  it.each([
    [0, 0, false],
    [30, 0, false],
    [31, 15, true],
    [90, 15, true],
    [91, 30, true],
    [180, 30, true],
    [181, 45, true],
    [400, 45, true],
  ])("%i days gives %i points", (days, points, fired) => {
    const s = ageOf(days);
    expect(s.id).toBe("AGE");
    expect(s.points).toBe(points);
    expect(s.fired).toBe(fired);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("words long ages as years with the day count, and middle ages as months (polish item 2)", () => {
    expect(ageOf(3889).evidence).toMatch(/, 10 years ago \(3,889 days\)\.$/);
    expect(ageOf(400).evidence).toMatch(/, 1 year ago \(400 days\)\.$/);
    expect(ageOf(200).evidence).toMatch(/, 6 months ago\.$/);
    expect(ageOf(61).evidence).toMatch(/, 2 months ago\.$/);
    expect(ageOf(45).evidence).toMatch(/, 45 days ago\.$/);
    expect(ageOf(0).evidence).toMatch(/, today\.$/);
  });

  it("falls back to firstSeen when firstPublished is null", () => {
    const ctx = makeCtx({ entry: makeEntry({ firstSeen: daysBefore(TODAY, 100) }) });
    const s = ageSignal(makeJob({ firstPublished: null }), ctx);
    expect(s.points).toBe(30);
    expect(s.evidence).toContain("First seen by Ghostlisted on");
    expect(s.evidence).toContain("21 Feb 2025");
    expect(s.evidence).toContain("3 months ago");
  });

  it("uses 'published on <date>' wording for Ashby", () => {
    const s = ageOf(60, "ashby");
    expect(s.evidence).toContain("published on 2 Apr 2025, 60 days ago");
  });

  it("keeps the Ashby wording out of other ATS evidence", () => {
    const s = ageOf(60, "greenhouse");
    expect(s.evidence).toContain("First published on 2 Apr 2025, 60 days ago");
    expect(s.evidence).not.toContain("re-publish");
    expect(s.evidence).not.toMatch(/^Listed as published on/);
  });

  it("uses firstSeen wording for Ashby when firstPublished is null", () => {
    const ctx = makeCtx({ entry: makeEntry({ firstSeen: daysBefore(TODAY, 5) }) });
    const s = ageSignal(makeJob({ ats: "ashby", firstPublished: null }), ctx);
    expect(s.evidence).toContain("First seen by Ghostlisted on");
  });

  it("converts an ISO date-time to its UTC day", () => {
    const s = ageSignal(makeJob({ firstPublished: "2025-05-01T23:30:00-05:00" }), makeCtx());
    expect(s.evidence).toContain("2 May 2025");
  });
});
