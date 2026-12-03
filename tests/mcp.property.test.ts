import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildBoard } from "../board/buildBoard";
import { checkJob, clampLimit, companyReport, findLiveJobs, listHaunted, renderResult } from "../mcp/queries";
import { arbBoardInput } from "./boardArbitraries";

const opts = { numRuns: 300 };

const arbBuilt = arbBoardInput.map((i) => buildBoard({ history: i.history, jobs: i.jobs, today: i.today }));

const arbLimit = fc.option(
  fc.oneof(fc.integer({ min: -10, max: 100 }), fc.double({ noNaN: false }), fc.constant(Infinity)),
  { nil: undefined },
);

describe("mcp query properties", () => {
  it("4.1 list_haunted never returns an ALIVE job", () => {
    // **Validates: Requirements 4.1**
    fc.assert(
      fc.property(
        arbBuilt,
        fc.option(fc.constantFrom<"GHOST" | "FADING">("GHOST", "FADING"), { nil: undefined }),
        fc.option(fc.constantFrom("Acme", "beta", "Café Co", "acme-labs"), { nil: undefined }),
        arbLimit,
        ({ board }, state, company, limit) => {
          const r = listHaunted(board, { state, company, limit });
          if (!r.ok) return false;
          return r.data.jobs.every((j) => j.state !== "ALIVE");
        },
      ),
      opts,
    );
  });

  it("4.2 list_haunted is sorted by score descending and within the clamped limit", () => {
    // **Validates: Requirements 4.2**
    fc.assert(
      fc.property(arbBuilt, arbLimit, ({ board }, limit) => {
        const r = listHaunted(board, { limit });
        if (!r.ok) return false;
        const scores = r.data.jobs.map((j) => j.score);
        const sorted = scores.every((s, i) => i === 0 || scores[i - 1]! >= s);
        return sorted && r.data.jobs.length <= clampLimit(limit);
      }),
      opts,
    );
  });

  it("4.3 find_live_jobs only returns ALIVE jobs", () => {
    // **Validates: Requirements 4.3**
    fc.assert(
      fc.property(
        arbBuilt,
        fc.constantFrom("engineer", "designer", "Evergreen", "talent pool", "e"),
        fc.option(fc.constantFrom("remote", "london", "new york"), { nil: undefined }),
        arbLimit,
        ({ board }, query, location, limit) => {
          const r = findLiveJobs(board, { query, location, limit });
          if (!r.ok) return false;
          return r.data.jobs.every((j) => j.state === "ALIVE") && r.data.jobs.length <= clampLimit(limit);
        },
      ),
      opts,
    );
  });

  it("4.4 check_job with a job's URL plus a query string or trailing slash returns that job", () => {
    // **Validates: Requirements 4.4**
    const arbSuffix = fc.oneof(
      fc.constant("/"),
      fc.stringMatching(/^[a-z0-9=&]{1,12}$/).map((q) => `?${q}`),
      fc.stringMatching(/^[a-z0-9]{1,8}$/).map((h) => `#${h}`),
      fc.stringMatching(/^[a-z0-9=&]{1,12}$/).map((q) => `/?${q}`),
    );
    fc.assert(
      fc.property(
        arbBuilt.filter(({ board }) => board.jobs.length > 0),
        fc.nat(),
        arbSuffix,
        ({ board }, pick, suffix) => {
          const job = board.jobs[pick % board.jobs.length]!;
          const r = checkJob(board, { url: job.url + suffix });
          if (!r.ok) return false;
          return r.data.matches.some((m) => m.url === job.url && m.title === job.title && m.company === job.company);
        },
      ),
      opts,
    );
  });

  it("4.5 no rendered query result contains fake, scam or lying", () => {
    // **Validates: Requirements 4.5**
    const banned = /fake|scam|lying/i;
    fc.assert(
      fc.property(
        arbBuilt,
        fc.constantFrom("Acme", "Beta", "Café Co", "Acme Labs", "Nobody"),
        fc.constantFrom("engineer", "designer", "fake", "scam lying", "x"),
        arbLimit,
        ({ board, stats }, company, query, limit) => {
          const first = board.jobs[0];
          const texts = [
            renderResult(listHaunted(board, { limit })),
            renderResult(listHaunted(board, { company, limit })),
            renderResult(findLiveJobs(board, { query, limit })),
            renderResult(companyReport(board, stats, { company })),
            renderResult(checkJob(board, { company, title: query })),
            renderResult(checkJob(board, first ? { url: first.url } : {})),
          ];
          return texts.every((t) => !banned.test(t));
        },
      ),
      opts,
    );
  });

  it("4.6 company_report totals equal the counts of that company's jobs on the board", () => {
    // **Validates: Requirements 4.6**
    fc.assert(
      fc.property(
        arbBuilt.filter(({ board }) => board.jobs.length > 0),
        fc.nat(),
        ({ board, stats }, pick) => {
          const company = board.jobs[pick % board.jobs.length]!.company;
          const mine = board.jobs.filter((j) => j.company === company);
          const r = companyReport(board, stats, { company });
          if (!r.ok) return false;
          const t = r.data.totals;
          return (
            t.jobs === mine.length &&
            t.alive === mine.filter((j) => j.state === "ALIVE").length &&
            t.fading === mine.filter((j) => j.state === "FADING").length &&
            t.ghost === mine.filter((j) => j.state === "GHOST").length &&
            t.alive + t.fading + t.ghost === t.jobs
          );
        },
      ),
      opts,
    );
  });
});
