import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { TOP_POSTINGS, mostHauntedFor, sharePercents } from "../app/_lib/company";
import { NUM_RUNS } from "./arbitraries";
import { makeBoardJob } from "./fixtures";

describe("mostHauntedFor (requirement 4.3)", () => {
  const job = (uid: string, slug: string, score: number, firstDate = "2025-01-01") =>
    makeBoardJob({ uid, companySlug: slug, score, firstDate });

  it("uses a limit of 20", () => {
    expect(TOP_POSTINGS).toBe(20);
  });

  it("returns only that company's postings, most haunted first", () => {
    const jobs = [job("a", "acme", 10), job("b", "beta", 99), job("c", "acme", 80), job("d", "acme", 45)];
    expect(mostHauntedFor(jobs, "acme").map((j) => j.uid)).toEqual(["c", "d", "a"]);
  });

  it("returns at most 20, keeping the highest scores", () => {
    const jobs = Array.from({ length: 35 }, (_, i) => job(`u${String(i).padStart(2, "0")}`, "acme", i));
    const top = mostHauntedFor(jobs, "acme");
    expect(top).toHaveLength(20);
    expect(top[0]?.score).toBe(34);
    expect(top.at(-1)?.score).toBe(15);
  });

  it("breaks ties by older first date, then uid, like the home page", () => {
    const jobs = [job("b", "acme", 50, "2025-03-01"), job("a", "acme", 50, "2025-03-01"), job("c", "acme", 50, "2024-01-01")];
    expect(mostHauntedFor(jobs, "acme").map((j) => j.uid)).toEqual(["c", "a", "b"]);
  });

  it("returns an empty list for an unknown company", () => {
    expect(mostHauntedFor([job("a", "acme", 10)], "nobody")).toEqual([]);
  });
});

describe("sharePercents (requirement 4.2)", () => {
  it("gives zeros when there are no postings", () => {
    expect(sharePercents(0, 0, 0)).toEqual([0, 0, 0]);
  });

  it("gives exact shares when they divide evenly", () => {
    expect(sharePercents(1, 1, 2)).toEqual([25, 25, 50]);
    expect(sharePercents(10, 0, 0)).toEqual([100, 0, 0]);
  });

  it("adds up to 100 when rounding would not", () => {
    expect(sharePercents(1, 1, 1)).toEqual([34, 33, 33]);
    expect(sharePercents(1, 2, 4)).toEqual([14, 29, 57]);
  });

  it("property: always 3 whole numbers from 0 to 100 that add up to 100 (or all 0)", () => {
    fc.assert(
      fc.property(fc.nat(5000), fc.nat(5000), fc.nat(5000), (a, f, g) => {
        const shares = sharePercents(a, f, g);
        const total = a + f + g;
        expect(shares.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)).toBe(true);
        expect(shares.reduce((s, n) => s + n, 0)).toBe(total === 0 ? 0 : 100);
        // A state with no postings never shows a share.
        if (a === 0) expect(shares[0]).toBe(0);
        if (f === 0) expect(shares[1]).toBe(0);
        if (g === 0) expect(shares[2]).toBe(0);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
