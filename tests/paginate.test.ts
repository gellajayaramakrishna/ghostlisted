import { describe, expect, it } from "vitest";
import { PAGE_SIZE, hasMore, visibleJobs } from "../app/_lib/paginate";

const items = Array.from({ length: 130 }, (_, i) => i);

describe("visibleJobs (requirement 2.8)", () => {
  it("uses a page size of 48", () => {
    expect(PAGE_SIZE).toBe(48);
  });

  it("shows the first 48 on page 1, in order", () => {
    expect(visibleJobs(items, 1)).toEqual(items.slice(0, 48));
  });

  it("adds 48 for each further page", () => {
    expect(visibleJobs(items, 2)).toHaveLength(96);
    expect(visibleJobs(items, 3)).toHaveLength(130);
  });

  it("stops at the end of the list", () => {
    expect(visibleJobs(items, 99)).toEqual(items);
  });

  it("never shows everything at once for a big list", () => {
    const big = Array.from({ length: 10_000 }, (_, i) => i);
    expect(visibleJobs(big, 1)).toHaveLength(48);
  });

  it("treats a page count below 1, or not a number, as 1", () => {
    expect(visibleJobs(items, 0)).toHaveLength(48);
    expect(visibleJobs(items, -3)).toHaveLength(48);
    expect(visibleJobs(items, Number.NaN)).toHaveLength(48);
    expect(visibleJobs(items, 1.9)).toHaveLength(48);
  });

  it("handles an empty list and a custom page size", () => {
    expect(visibleJobs([], 1)).toEqual([]);
    expect(visibleJobs(items, 2, 5)).toEqual(items.slice(0, 10));
  });
});

describe("hasMore", () => {
  it("is true while items remain beyond the visible pages", () => {
    expect(hasMore(130, 1)).toBe(true);
    expect(hasMore(130, 2)).toBe(true);
  });

  it("is false when everything is shown", () => {
    expect(hasMore(130, 3)).toBe(false);
    expect(hasMore(48, 1)).toBe(false);
    expect(hasMore(0, 1)).toBe(false);
  });

  it("is true for exactly one item more than a page", () => {
    expect(hasMore(49, 1)).toBe(true);
  });
});
