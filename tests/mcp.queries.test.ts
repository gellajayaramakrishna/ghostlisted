import { describe, expect, it } from "vitest";
import {
  checkJob,
  clampLimit,
  companyReport,
  findLiveJobs,
  listHaunted,
  normalizeUrl,
  renderJob,
  renderResult,
} from "../mcp/queries";
import type { Board, BoardJob, BoardState, Stats } from "../board/types";

function job(over: Partial<BoardJob> & { uid: string }): BoardJob {
  return {
    company: "Acme",
    companySlug: "acme",
    ats: "greenhouse",
    title: "Engineer",
    location: "Remote",
    url: `https://boards.example.com/acme/jobs/${over.uid}`,
    score: 0,
    state: "ALIVE",
    signals: [],
    firstDate: "2026-01-01",
    firstDateSource: "first-seen",
    explanation: "No stale signals.",
    timeline: [],
    ...over,
  };
}

const sig = (id: string) => ({ id, points: 30, evidence: "First seen 94 days ago" });

const jobs: BoardJob[] = [
  job({ uid: "a1", title: "Backend Engineer", score: 70, state: "GHOST", signals: [sig("age")], explanation: "Old." }),
  job({ uid: "a2", title: "Data Engineer", score: 40, state: "FADING", signals: [sig("repost")] }),
  job({ uid: "a3", title: "Designer", score: 70, state: "GHOST" }),
  job({ uid: "a4", title: "Senior Engineer", score: 5, state: "ALIVE", firstDate: "2026-03-01", location: "Berlin, Germany" }),
  job({ uid: "a5", title: "Platform Engineer", score: 0, state: "ALIVE", firstDate: "2026-05-01", location: "Remote" }),
  job({ uid: "a6", title: "Engineer Manager", score: 0, state: "ALIVE", firstDate: "2026-05-01", location: "Remote" }),
  job({ uid: "a7", title: "Ghost Writer", score: 55, state: "GHOST" }),
  job({ uid: "a8", title: "Fading Analyst", score: 45, state: "FADING" }),
  // Other company
  job({
    uid: "b1",
    company: "Globex",
    companySlug: "globex",
    title: "Backend Engineer",
    score: 90,
    state: "GHOST",
    url: "https://Jobs.Globex.com/Careers/42/",
  }),
  job({ uid: "b2", company: "Globex", companySlug: "globex", title: "Sales Lead", score: 0, state: "ALIVE" }),
];

const board: Board = { generatedFor: "2026-06-01", jobs };

const count = (company: string, state: BoardState) =>
  jobs.filter((j) => j.company === company && j.state === state).length;

const stats: Stats = {
  generatedFor: "2026-06-01",
  totals: { jobs: jobs.length, alive: 5, fading: 2, ghost: 4, withSignals: 6 },
  companies: [
    {
      name: "Acme",
      slug: "acme",
      ats: "greenhouse",
      jobs: 8,
      alive: count("Acme", "ALIVE"),
      fading: count("Acme", "FADING"),
      ghost: count("Acme", "GHOST"),
      countChange: { fromDate: "2026-05-01", fromCount: 10, toDate: "2026-06-01", toCount: 8 },
    },
    { name: "Globex", slug: "globex", ats: "lever", jobs: 2, alive: 1, fading: 0, ghost: 1, countChange: null },
    { name: "Emptyco", slug: "emptyco", ats: "ashby", jobs: 0, alive: 0, fading: 0, ghost: 0, countChange: null },
  ],
};

function ok<T>(r: { ok: boolean } & Record<string, unknown>): T {
  if (!r.ok) throw new Error("expected ok result: " + JSON.stringify(r));
  return r as unknown as T;
}

describe("normalizeUrl", () => {
  it("lowercases host, drops query, hash and one trailing slash", () => {
    expect(normalizeUrl("https://EXAMPLE.com/Jobs/1/?utm=x#top")).toBe("https://example.com/Jobs/1");
  });
  it("treats equivalent urls as equal", () => {
    const base = "https://boards.example.com/acme/jobs/1";
    expect(normalizeUrl(base + "/")).toBe(normalizeUrl(base));
    expect(normalizeUrl(base + "?gh_src=abc")).toBe(normalizeUrl(base));
    expect(normalizeUrl(base + "#apply")).toBe(normalizeUrl(base));
  });
  it("trims whitespace and handles a bare host", () => {
    expect(normalizeUrl("  https://Example.com/  ")).toBe("https://example.com");
  });
  it("falls back to trimmed lowercase text when unparseable", () => {
    expect(normalizeUrl("  Not A URL ")).toBe("not a url");
  });
});

describe("clampLimit", () => {
  it("defaults to 10 when missing or not finite", () => {
    expect(clampLimit(undefined)).toBe(10);
    expect(clampLimit(NaN)).toBe(10);
    expect(clampLimit(Infinity)).toBe(10);
  });
  it("clamps to 1..50 and truncates", () => {
    expect(clampLimit(0)).toBe(1);
    expect(clampLimit(-5)).toBe(1);
    expect(clampLimit(51)).toBe(50);
    expect(clampLimit(1000)).toBe(50);
    expect(clampLimit(7.9)).toBe(7);
  });
});

describe("check_job", () => {
  it("finds a job by exact url", () => {
    const r = ok<{ data: { matches: { title: string }[] } }>(checkJob(board, { url: jobs[0]!.url }));
    expect(r.data.matches).toHaveLength(1);
    expect(r.data.matches[0]!.title).toBe("Backend Engineer");
  });
  it("normalizes both sides (host case, query, hash, trailing slash)", () => {
    const r = ok<{ data: { matches: { company: string }[] } }>(
      checkJob(board, { url: "https://jobs.globex.com/Careers/42?ref=x#y" }),
    );
    expect(r.data.matches.map((m) => m.company)).toEqual(["Globex"]);
  });
  it("returns an empty match list for an unknown url", () => {
    const r = ok<{ summary: string; data: { matches: unknown[] } }>(checkJob(board, { url: "https://nope.example/1" }));
    expect(r.data.matches).toEqual([]);
    expect(r.summary).toMatch(/No matching posting/);
  });
  it("matches by company and title, case-insensitive", () => {
    const r = ok<{ data: { matches: { company: string; title: string }[] } }>(
      checkJob(board, { company: "ACME", title: "backend" }),
    );
    expect(r.data.matches.map((m) => m.title)).toEqual(["Backend Engineer"]);
    expect(r.data.matches[0]!.company).toBe("Acme");
  });
  it("accepts a company slug", () => {
    const r = ok<{ data: { matches: unknown[] } }>(checkJob(board, { company: "globex", title: "engineer" }));
    expect(r.data.matches).toHaveLength(1);
  });
  it("matches title without company across companies, highest score first", () => {
    const r = ok<{ data: { matches: { company: string }[] } }>(checkJob(board, { title: "Backend Engineer" }));
    expect(r.data.matches.map((m) => m.company)).toEqual(["Globex", "Acme"]);
  });
  it("returns at most 5 matches", () => {
    const r = ok<{ data: { matches: unknown[] } }>(checkJob(board, { title: "engineer" }));
    expect(r.data.matches.length).toBe(5);
  });
  it("returns an input error with neither url nor title", () => {
    for (const input of [{}, { company: "Acme" }, { url: "  ", title: " " }]) {
      const r = checkJob(board, input);
      expect(r.ok).toBe(false);
    }
  });
  it("includes state and score in the summary", () => {
    const r = ok<{ summary: string }>(checkJob(board, { url: jobs[0]!.url }));
    expect(r.summary).toBe("1 match. Ghost (score 70): Backend Engineer at Acme.");
  });
});

describe("list_haunted", () => {
  type R = { data: { jobs: { uid?: string; title: string; state: string; score: number; company: string }[] } };
  it("returns only GHOST and FADING sorted by score desc then title", () => {
    const r = ok<R>(listHaunted(board, { limit: 50 }));
    expect(r.data.jobs.every((j) => j.state !== "ALIVE")).toBe(true);
    expect(r.data.jobs.map((j) => j.title)).toEqual([
      "Backend Engineer", // Globex 90
      "Backend Engineer", // Acme 70
      "Designer", // 70
      "Ghost Writer", // 55
      "Fading Analyst", // 45
      "Data Engineer", // 40
    ]);
    expect(r.data.jobs[0]!.company).toBe("Globex");
  });
  it("filters by state", () => {
    const r = ok<R>(listHaunted(board, { state: "FADING", limit: 50 }));
    expect(r.data.jobs.map((j) => j.state)).toEqual(["FADING", "FADING"]);
  });
  it("filters by company name or slug", () => {
    const r = ok<R>(listHaunted(board, { company: "GLOBEX" }));
    expect(r.data.jobs).toHaveLength(1);
    const r2 = ok<R>(listHaunted(board, { company: "acme", limit: 50 }));
    expect(r2.data.jobs.every((j) => j.company === "Acme")).toBe(true);
  });
  it("defaults the limit to 10 and clamps to 1..50", () => {
    const many: Board = {
      generatedFor: "x",
      jobs: Array.from({ length: 80 }, (_, i) => job({ uid: `m${String(i).padStart(2, "0")}`, title: `T${i}`, score: 50, state: "GHOST" })),
    };
    expect(ok<R>(listHaunted(many, {})).data.jobs).toHaveLength(10);
    expect(ok<R>(listHaunted(many, { limit: 0 })).data.jobs).toHaveLength(1);
    expect(ok<R>(listHaunted(many, { limit: 500 })).data.jobs).toHaveLength(50);
    expect(ok<R>(listHaunted(many, { limit: 3 })).data.jobs).toHaveLength(3);
  });
  it("returns an empty list for an unknown company", () => {
    const r = ok<R & { summary: string }>(listHaunted(board, { company: "Nobody" }));
    expect(r.data.jobs).toEqual([]);
    expect(r.summary).toMatch(/^0 postings/);
  });
});

describe("company_report", () => {
  type R = {
    data: {
      company: string;
      totals: { jobs: number; alive: number; fading: number; ghost: number };
      stalePercent: number;
      countChange: unknown;
      topPostings: { title: string; score: number }[];
    };
  };
  it("returns totals, stale share, count change and top 5", () => {
    const r = ok<R>(companyReport(board, stats, { company: "acme" }));
    expect(r.data.company).toBe("Acme");
    expect(r.data.totals).toEqual({ jobs: 8, alive: 3, fading: 2, ghost: 3 });
    expect(r.data.stalePercent).toBe(62.5);
    expect(r.data.countChange).toEqual(stats.companies[0]!.countChange);
    expect(r.data.topPostings).toHaveLength(5);
    const scores = r.data.topPostings.map((p) => p.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores[0]).toBe(70);
  });
  it("uses null count change when unknown", () => {
    const r = ok<R>(companyReport(board, stats, { company: "Globex" }));
    expect(r.data.countChange).toBeNull();
    expect(r.data.totals.jobs).toBe(2);
    expect(r.data.stalePercent).toBe(50);
  });
  it("reports 0% for a known company with no jobs", () => {
    const r = ok<R>(companyReport(board, stats, { company: "Emptyco" }));
    expect(r.data.totals.jobs).toBe(0);
    expect(r.data.stalePercent).toBe(0);
    expect(r.data.topPostings).toEqual([]);
  });
  it("errors on an unknown company", () => {
    const r = companyReport(board, stats, { company: "Nobody" });
    expect(r).toEqual({ ok: false, error: 'Company "Nobody" was not found on the board.' });
  });
  it("errors on a missing company", () => {
    expect(companyReport(board, stats, { company: "  " }).ok).toBe(false);
    expect(companyReport(board, stats, {} as { company: string }).ok).toBe(false);
  });
});

describe("find_live_jobs", () => {
  type R = { data: { jobs: { uid?: string; title: string; state: string; firstDate: string; location: string }[] } };
  it("returns only ALIVE jobs, newest first, then title", () => {
    const r = ok<R>(findLiveJobs(board, { query: "engineer" }));
    expect(r.data.jobs.every((j) => j.state === "ALIVE")).toBe(true);
    expect(r.data.jobs.map((j) => j.title)).toEqual(["Engineer Manager", "Platform Engineer", "Senior Engineer"]);
    const dates = r.data.jobs.map((j) => j.firstDate);
    expect(dates).toEqual([...dates].sort().reverse());
  });
  it("requires every query word, any order, case-insensitive", () => {
    const r = ok<R>(findLiveJobs(board, { query: "ENGINEER senior" }));
    expect(r.data.jobs.map((j) => j.title)).toEqual(["Senior Engineer"]);
  });
  it("filters by location substring", () => {
    const r = ok<R>(findLiveJobs(board, { query: "engineer", location: "berlin" }));
    expect(r.data.jobs.map((j) => j.title)).toEqual(["Senior Engineer"]);
  });
  it("never returns ghost or fading jobs even when they match", () => {
    const r = ok<R>(findLiveJobs(board, { query: "ghost writer" }));
    expect(r.data.jobs).toEqual([]);
  });
  it("applies the limit with clamping", () => {
    expect(ok<R>(findLiveJobs(board, { query: "engineer", limit: 1 })).data.jobs).toHaveLength(1);
    expect(ok<R>(findLiveJobs(board, { query: "engineer", limit: -3 })).data.jobs).toHaveLength(1);
    expect(ok<R>(findLiveJobs(board, { query: "engineer", limit: 999 })).data.jobs).toHaveLength(3);
  });
  it("errors on an empty or missing query", () => {
    expect(findLiveJobs(board, { query: "   " }).ok).toBe(false);
    expect(findLiveJobs(board, {} as { query: string }).ok).toBe(false);
  });
});

describe("renderJob", () => {
  it("exposes exactly the required fields and no timeline", () => {
    const rendered = renderJob(jobs[0]!);
    expect(Object.keys(rendered).sort()).toEqual(
      [
        "company", "title", "location", "url", "state", "score",
        "firstDate", "firstDateSource", "signals", "explanation",
      ].sort(),
    );
    expect(rendered.signals).toEqual([{ id: "age", points: 30, evidence: "First seen 94 days ago" }]);
    expect(rendered.explanation).toBe("Old.");
  });
});

describe("renderResult / banned words (requirement 2.7)", () => {
  it("renders summary, blank line, then JSON", () => {
    const text = renderResult(listHaunted(board, { limit: 1 }));
    const [summary, blank, ...rest] = text.split("\n");
    expect(summary).toMatch(/^1 posting/);
    expect(blank).toBe("");
    expect(() => JSON.parse(rest.join("\n"))).not.toThrow();
  });
  it("renders errors as one line", () => {
    expect(renderResult(checkJob(board, {}))).toBe("Give a url, or a title (optionally with a company).");
  });
  it("removes banned words from data and errors, in any case", () => {
    const dirty: Board = {
      generatedFor: "x",
      jobs: [
        job({
          uid: "z1",
          title: "Fake Scam Lying Role",
          company: "Scammers",
          companySlug: "scammers",
          state: "GHOST",
          score: 80,
          explanation: "This is a FAKE job, a Scam, and the employer is lying.",
          signals: [{ id: "age", points: 10, evidence: "scam fake lying" }],
        }),
      ],
    };
    const texts = [
      renderResult(listHaunted(dirty, {})),
      renderResult(checkJob(dirty, { title: "role" })),
      renderResult(companyReport(dirty, stats, { company: "scammers" })),
      renderResult(companyReport(dirty, stats, { company: "fakeco" })),
      renderResult(checkJob(dirty, { url: "https://x.example/lying" })),
    ];
    for (const t of texts) expect(t).not.toMatch(/fake|scam|lying/i);
    expect(texts[0]).toContain("[removed]");
  });
});
