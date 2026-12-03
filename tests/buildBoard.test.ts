import { describe, expect, it } from "vitest";
import { buildBoard } from "../board/buildBoard";
import { BOARD_JOB_FIELDS } from "../board/types";
import type { SnapshotJob } from "../collector/types";
import type { ScoringHistory } from "../scoring/types";
import { makeEntry } from "./fixtures";

const TODAY = "2025-06-01";

const snap = (over: Partial<SnapshotJob> & Pick<SnapshotJob, "uid" | "company" | "ats">): SnapshotJob => ({
  title: "Senior Engineer",
  location: "Remote",
  url: `https://example.com/${over.uid}`,
  requisitionKey: null,
  firstPublished: null,
  updatedAt: null,
  fetchedAt: `${TODAY}T06:00:00.000Z`,
  descriptionHash: "h",
  evergreenPhrases: [],
  ...over,
});

const history: ScoringHistory = {
  jobs: {
    // Old, shares a requisition key with a much older closed posting, talent-pool wording: 45 + 25 + 15.
    "greenhouse:Acme:1": makeEntry({ company: "Acme", requisitionKey: "R1", firstPublished: "2024-01-01", firstSeen: "2025-05-01" }),
    // Closed: in history, not in the snapshot.
    "greenhouse:Acme:0": makeEntry({ company: "Acme", requisitionKey: "R1", firstPublished: "2023-06-01" }),
    // Beta is shrinking (10 to 6): 0 + 10.
    "lever:Beta:a": makeEntry({ company: "Beta", firstSeen: TODAY, descriptionHash: "hb" }),
    // 100 days old: 30 + 10.
    "lever:Beta:b": makeEntry({ company: "Beta", firstSeen: "2025-05-01", firstPublished: "2025-02-21", descriptionHash: "hc" }),
  },
  companyCounts: {
    Acme: { [TODAY]: 1 },
    Beta: { "2025-05-01": 10, [TODAY]: 6 },
  },
};

const jobs: SnapshotJob[] = [
  snap({ uid: "lever:Beta:b", company: "Beta", ats: "lever", firstPublished: "2025-02-21T00:00:00.000Z" }),
  snap({
    uid: "greenhouse:Acme:1",
    company: "Acme",
    ats: "greenhouse",
    requisitionKey: "R1",
    firstPublished: "2024-01-01T00:00:00.000Z",
    evergreenPhrases: ["talent pool"],
  }),
  snap({ uid: "lever:Beta:a", company: "Beta", ats: "lever" }),
  snap({ uid: "lever:Beta:orphan", company: "Beta", ats: "lever" }),
];

const result = buildBoard({ history, jobs, today: TODAY });
const byUid = (uid: string) => result.board.jobs.find((j) => j.uid === uid)!;

describe("buildBoard", () => {
  it("includes only jobs that are in history, and counts the skipped one (1.7)", () => {
    expect(result.board.jobs.map((j) => j.uid)).toEqual(["greenhouse:Acme:1", "lever:Beta:a", "lever:Beta:b"]);
    expect(result.skipped).toBe(1);
  });

  it("skips a repeated uid", () => {
    const again = buildBoard({ history, jobs: [...jobs, jobs[1]!], today: TODAY });
    expect(again.board.jobs).toHaveLength(3);
    expect(again.skipped).toBe(2);
  });

  it("sorts jobs by uid (1.9)", () => {
    const uids = result.board.jobs.map((j) => j.uid);
    expect(uids).toEqual([...uids].sort());
  });

  it("has exactly the board fields (1.4)", () => {
    for (const job of result.board.jobs) expect(Object.keys(job).sort()).toEqual([...BOARD_JOB_FIELDS].sort());
  });

  it("scores with the real scoring code", () => {
    expect(byUid("greenhouse:Acme:1")).toMatchObject({ score: 85, state: "GHOST" });
    expect(byUid("lever:Beta:b")).toMatchObject({ score: 40, state: "FADING" });
    expect(byUid("lever:Beta:a")).toMatchObject({ score: 10, state: "ALIVE" });
  });

  it("keeps fired signals only, as { id, points, evidence }", () => {
    const ghost = byUid("greenhouse:Acme:1");
    expect(ghost.signals.map((s) => [s.id, s.points])).toEqual([
      ["AGE", 45],
      ["REPOST", 25],
      ["EVERGREEN", 15],
    ]);
    for (const s of ghost.signals) {
      expect(Object.keys(s).sort()).toEqual(["evidence", "id", "points"]);
      expect(s.evidence.length).toBeGreaterThan(0);
    }
  });

  it("gives a job with no fired signals an empty signals list and the template explanation", () => {
    const quiet = buildBoard({
      history: { jobs: { u: makeEntry({ company: "Solo", firstSeen: TODAY }) }, companyCounts: { Solo: { [TODAY]: 1 } } },
      jobs: [snap({ uid: "u", company: "Solo", ats: "lever" })],
      today: TODAY,
    }).board.jobs[0]!;
    expect(quiet).toMatchObject({ score: 0, state: "ALIVE", signals: [] });
    expect(quiet.explanation).toBe("No stale signals were found in the available data.");
  });

  it("uses the scoring explanation, which quotes the evidence", () => {
    const ghost = byUid("greenhouse:Acme:1");
    for (const s of ghost.signals) expect(ghost.explanation).toContain(s.evidence);
  });

  it("sets firstDate and its source", () => {
    expect(byUid("greenhouse:Acme:1")).toMatchObject({ firstDate: "2024-01-01", firstDateSource: "published" });
    expect(byUid("lever:Beta:a")).toMatchObject({ firstDate: TODAY, firstDateSource: "first-seen" });
  });

  it("builds a timeline with the first date and the earlier posting", () => {
    expect(byUid("greenhouse:Acme:1").timeline.map((e) => [e.date, e.kind])).toEqual([
      ["2023-06-01", "earlier-posting"],
      ["2024-01-01", "first-published"],
    ]);
  });

  it("links an earlier posting that is still in the snapshot, and words the event without ids", () => {
    const withOpenEarlier = buildBoard({
      history,
      jobs: [
        ...jobs,
        snap({ uid: "greenhouse:Acme:0", company: "Acme", ats: "greenhouse", url: "https://boards.example.com/acme/0", requisitionKey: "R1", firstPublished: "2023-06-01T00:00:00.000Z" }),
      ],
      today: TODAY,
    });
    const events = withOpenEarlier.board.jobs.find((j) => j.uid === "greenhouse:Acme:1")!.timeline;
    expect(events[0]).toMatchObject({
      kind: "earlier-posting",
      text: "An earlier Greenhouse posting first appeared on 1 Jun 2023 (same requisition key).",
      url: "https://boards.example.com/acme/0",
    });
    // The same event without the open posting has no link.
    expect(byUid("greenhouse:Acme:1").timeline[0]).not.toHaveProperty("url");
  });

  it("assigns company slugs", () => {
    expect(byUid("greenhouse:Acme:1").companySlug).toBe("acme");
    expect(byUid("lever:Beta:a").companySlug).toBe("beta");
  });

  it("builds stats: totals and per-company counts", () => {
    expect(result.stats.generatedFor).toBe(TODAY);
    expect(result.stats.totals).toEqual({ jobs: 3, alive: 1, fading: 1, ghost: 1, withSignals: 3 });
    expect(result.stats.companies.map((c) => [c.name, c.slug, c.ats, c.jobs, c.alive, c.fading, c.ghost])).toEqual([
      ["Acme", "acme", "greenhouse", 1, 0, 0, 1],
      ["Beta", "beta", "lever", 2, 1, 1, 0],
    ]);
  });

  it("puts the open-job count change in stats, or null with one day of counts", () => {
    const [acme, beta] = result.stats.companies;
    expect(acme?.countChange).toBeNull();
    expect(beta?.countChange).toEqual({ fromDate: "2025-05-01", fromCount: 10, toDate: TODAY, toCount: 6 });
  });

  it("leaves out a company with no jobs in the board", () => {
    const empty = buildBoard({ history: { jobs: {}, companyCounts: { Ghostless: { [TODAY]: 0 } } }, jobs: [], today: TODAY });
    expect(empty.stats.companies).toEqual([]);
    expect(empty.board.jobs).toEqual([]);
  });

  it("never copies description text, even from a stray field on the input", () => {
    const stray = { ...jobs[1]!, descriptionText: "SECRET FULL DESCRIPTION TEXT" } as SnapshotJob;
    const out = buildBoard({ history, jobs: [stray], today: TODAY });
    expect(JSON.stringify(out)).not.toContain("SECRET FULL DESCRIPTION TEXT");
    expect(JSON.stringify(out)).not.toContain("descriptionText");
  });

  it("gives the same output for the same input (1.9)", () => {
    expect(buildBoard({ history, jobs, today: TODAY })).toEqual(result);
    expect(buildBoard({ history, jobs: [...jobs].reverse(), today: TODAY })).toEqual(result);
  });
});
