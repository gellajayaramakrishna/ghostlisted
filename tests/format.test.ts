import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { describeAge, formatDay, formatInteger } from "../scoring/format";
import { NUM_RUNS } from "./arbitraries";

describe("formatInteger", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1,000"],
    [3889, "3,889"],
    [1234567, "1,234,567"],
  ])("%i becomes %s", (n, text) => {
    expect(formatInteger(n)).toBe(text);
  });
});

describe("formatDay", () => {
  it.each([
    ["2013-03-08", "8 Mar 2013"],
    ["2026-12-01", "1 Dec 2026"],
    ["2025-01-31", "31 Jan 2025"],
    ["2024-02-29", "29 Feb 2024"],
  ])("%s becomes %s", (day, text) => {
    expect(formatDay(day)).toBe(text);
  });

  it("accepts an ISO date-time and reads it as a UTC day", () => {
    expect(formatDay("2025-05-01T23:30:00-05:00")).toBe("2 May 2025");
  });

  it("property: always 'D Mon YYYY' with no leading zero", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20000 }), (n) => {
        const day = new Date(Date.UTC(1990, 0, 1) + n * 86_400_000).toISOString().slice(0, 10);
        expect(formatDay(day)).toMatch(/^[1-9]\d? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

describe("describeAge (polish pass, item 2)", () => {
  it.each([
    [0, "today"],
    [1, "1 day ago"],
    [2, "2 days ago"],
    [45, "45 days ago"],
    [60, "60 days ago"],
  ])("%i days is '%s'", (days, text) => {
    expect(describeAge(days)).toBe(text);
  });

  it.each([
    [61, "2 months ago"],
    [100, "3 months ago"],
    [180, "5 months ago"],
    [300, "9 months ago"],
    [364, "11 months ago"],
    [365, "11 months ago"],
  ])("%i days is '%s'", (days, text) => {
    expect(describeAge(days)).toBe(text);
  });

  it.each([
    [366, "1 year ago (366 days)"],
    [700, "1 year ago (700 days)"],
    [731, "2 years ago (731 days)"],
    [3889, "10 years ago (3,889 days)"],
  ])("%i days is '%s'", (days, text) => {
    expect(describeAge(days)).toBe(text);
  });

  it("treats a negative or fractional input safely", () => {
    expect(describeAge(-5)).toBe("today");
    expect(describeAge(10.9)).toBe("10 days ago");
  });

  it("property: the unit grows with age, and every result is non-empty", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 40000 }), (days) => {
        const text = describeAge(days);
        expect(text.length).toBeGreaterThan(0);
        if (days > 365) expect(text).toMatch(/^\d+ years? ago \([\d,]+ days\)$/);
        else if (days > 60) expect(text).toMatch(/^\d+ months? ago$/);
        else expect(text).toMatch(/^(today|\d+ days? ago)$/);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("property: months never decrease as days increase (up to a year)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 61, max: 364 }), (days) => {
        const months = (d: number) => Number(/^(\d+) month/.exec(describeAge(d))![1]);
        expect(months(days + 1)).toBeGreaterThanOrEqual(months(days));
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
