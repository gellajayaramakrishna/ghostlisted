import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { NO_FILTERS, filterJobs, type Filters } from "../app/_lib/filters";
import { sortJobs, type SortKey } from "../app/_lib/sort";
import type { BoardJob } from "../board/types";
import { NUM_RUNS } from "./arbitraries";
import { arbBoardJobs, arbFilters } from "./boardArbitraries";

const opts = { numRuns: NUM_RUNS };

/** An independent statement of "matches every set filter". */
function matches(job: BoardJob, f: Filters): boolean {
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = `${job.company} ${job.title}`.toLowerCase();
  return (
    (f.company === "" || job.companySlug === f.company) &&
    (f.states.length === 0 || f.states.includes(job.state)) &&
    (f.location.trim() === "" || job.location.toLowerCase().includes(f.location.trim().toLowerCase())) &&
    words.every((w) => haystack.includes(w))
  );
}

describe("list properties", () => {
  // Requirement 8.6
  it("filtering returns a subset of the list, in the same order", () => {
    fc.assert(
      fc.property(arbBoardJobs, arbFilters, (jobs, filters) => {
        const result = filterJobs(jobs, filters);
        let from = 0;
        for (const job of result) {
          const index = jobs.indexOf(job, from);
          expect(index).toBeGreaterThanOrEqual(from);
          from = index + 1;
        }
        expect(result.length).toBeLessThanOrEqual(jobs.length);
      }),
      opts,
    );
  });

  it("filtering returns exactly the jobs that match every set filter", () => {
    fc.assert(
      fc.property(arbBoardJobs, arbFilters, (jobs, filters) => {
        expect(filterJobs(jobs, filters)).toEqual(jobs.filter((job) => matches(job, filters)));
      }),
      opts,
    );
  });

  it("no filters returns every job, and adding a filter never adds jobs", () => {
    fc.assert(
      fc.property(arbBoardJobs, arbFilters, (jobs, filters) => {
        expect(filterJobs(jobs, NO_FILTERS)).toEqual(jobs);
        expect(filterJobs(jobs, filters).length).toBeLessThanOrEqual(jobs.length);
      }),
      opts,
    );
  });

  // Requirement 8.6
  it("sorting returns a permutation of the list and leaves the input alone", () => {
    fc.assert(
      fc.property(arbBoardJobs, fc.constantFrom<SortKey>("most-haunted", "newest"), (jobs, key) => {
        const before = [...jobs];
        const sorted = sortJobs(jobs, key);
        expect(jobs).toEqual(before);
        expect(sorted).toHaveLength(jobs.length);
        expect(sorted.map((j) => j.uid).sort()).toEqual(jobs.map((j) => j.uid).sort());
      }),
      opts,
    );
  });

  it("sorting follows the documented order and is idempotent", () => {
    fc.assert(
      fc.property(arbBoardJobs, (jobs) => {
        const haunted = sortJobs(jobs, "most-haunted");
        for (let i = 0; i + 1 < haunted.length; i++) {
          const a = haunted[i]!;
          const b = haunted[i + 1]!;
          expect(a.score >= b.score).toBe(true);
          if (a.score === b.score) expect(a.firstDate <= b.firstDate).toBe(true);
          if (a.score === b.score && a.firstDate === b.firstDate) expect(a.uid < b.uid).toBe(true);
        }
        expect(sortJobs(haunted, "most-haunted")).toEqual(haunted);

        const newest = sortJobs(jobs, "newest");
        for (let i = 0; i + 1 < newest.length; i++) {
          const a = newest[i]!;
          const b = newest[i + 1]!;
          expect(a.firstDate >= b.firstDate).toBe(true);
          if (a.firstDate === b.firstDate) expect(a.uid < b.uid).toBe(true);
        }
        expect(sortJobs(newest, "newest")).toEqual(newest);
      }),
      opts,
    );
  });
});
