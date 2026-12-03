import { describe, it, expect } from "vitest";
import { hashText, normalizeText } from "../collector/hash";
import { carryForwardFirstPublished, emptyHistory, updateHistory } from "../collector/history";
import type { Job } from "../collector/types";

const job = (over: Partial<Job> = {}): Job => ({
  uid: "greenhouse:Acme:1",
  company: "Acme",
  ats: "greenhouse",
  title: "Senior Engineer",
  location: "Remote",
  url: "https://example.com/1",
  descriptionText: "Build things.",
  requisitionKey: "R1",
  firstPublished: null,
  updatedAt: null,
  fetchedAt: "2025-06-01T06:00:00.000Z",
  ...over,
});

const run = (jobs: Job[], company = "Acme") => [{ company, jobs }];

describe("updateHistory", () => {
  it("creates an entry for a new uid with firstSeen = lastSeen = today (2.5)", () => {
    const h = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    expect(h.jobs["greenhouse:Acme:1"]).toEqual({
      firstSeen: "2025-06-01",
      lastSeen: "2025-06-01",
      updatedAts: [],
      descriptionHash: hashText("Build things."),
      contentHashes: [hashText("Senior Engineer\nBuild things.")],
      company: "Acme",
      titleKey: normalizeText("Senior Engineer"),
      requisitionKey: "R1",
      firstPublished: null,
    });
  });

  it("updates lastSeen but not firstSeen for a returning uid (2.6)", () => {
    const day1 = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    const day2 = updateHistory(day1, run([job()]), "2025-06-02");
    const entry = day2.jobs["greenhouse:Acme:1"]!;
    expect(entry.firstSeen).toBe("2025-06-01");
    expect(entry.lastSeen).toBe("2025-06-02");
  });

  it("records distinct updatedAt values in the order seen (2.2)", () => {
    let h = updateHistory(emptyHistory(), run([job({ updatedAt: "2025-05-01T00:00:00Z" })]), "2025-06-01");
    h = updateHistory(h, run([job({ updatedAt: "2025-05-01T00:00:00Z" })]), "2025-06-02");
    h = updateHistory(h, run([job({ updatedAt: "2025-05-20T00:00:00Z" })]), "2025-06-03");
    h = updateHistory(h, run([job({ updatedAt: null })]), "2025-06-04");
    expect(h.jobs["greenhouse:Acme:1"]!.updatedAts).toEqual([
      "2025-05-01T00:00:00Z",
      "2025-05-20T00:00:00Z",
    ]);
  });

  it("adds a content hash when the title or description changes, and keeps the old one", () => {
    let h = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    h = updateHistory(h, run([job({ descriptionText: "New text." })]), "2025-06-02");
    h = updateHistory(h, run([job({ descriptionText: "New text." })]), "2025-06-03");
    const entry = h.jobs["greenhouse:Acme:1"]!;
    expect(entry.contentHashes).toEqual([
      hashText("Senior Engineer\nBuild things."),
      hashText("Senior Engineer\nNew text."),
    ]);
    expect(entry.descriptionHash).toBe(hashText("New text."));
  });

  it("keeps one content hash when nothing changed", () => {
    let h = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    h = updateHistory(h, run([job()]), "2025-06-02");
    expect(h.jobs["greenhouse:Acme:1"]!.contentHashes).toHaveLength(1);
  });

  it("stores the open-job count per company per day (2.4)", () => {
    let h = updateHistory(emptyHistory(), run([job(), job({ uid: "greenhouse:Acme:2" })]), "2025-06-01");
    h = updateHistory(h, run([job()]), "2025-06-02");
    expect(h.companyCounts).toEqual({ Acme: { "2025-06-01": 2, "2025-06-02": 1 } });
  });

  it("records a count of 0 for a company that was fetched and has no jobs", () => {
    const h = updateHistory(emptyHistory(), run([], "Empty Co"), "2025-06-01");
    expect(h.companyCounts).toEqual({ "Empty Co": { "2025-06-01": 0 } });
  });

  it("leaves a company and its jobs untouched when it is not in the results (1.11)", () => {
    const day1 = updateHistory(
      emptyHistory(),
      [...run([job()]), ...run([job({ uid: "lever:Beta:9", company: "Beta" })], "Beta")],
      "2025-06-01",
    );
    const day2 = updateHistory(day1, run([job()]), "2025-06-02");
    expect(day2.jobs["lever:Beta:9"]).toEqual(day1.jobs["lever:Beta:9"]);
    expect(day2.companyCounts.Beta).toEqual({ "2025-06-01": 1 });
  });

  it("fills in firstPublished when it becomes known later, and never overwrites it", () => {
    let h = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    expect(h.jobs["greenhouse:Acme:1"]!.firstPublished).toBeNull();

    h = updateHistory(h, run([job({ firstPublished: "2025-03-03T14:00:00.000Z" })]), "2025-06-02");
    expect(h.jobs["greenhouse:Acme:1"]!.firstPublished).toBe("2025-03-03");

    h = updateHistory(h, run([job({ firstPublished: "2025-05-30T00:00:00.000Z" })]), "2025-06-03");
    expect(h.jobs["greenhouse:Acme:1"]!.firstPublished).toBe("2025-03-03");
  });

  it("does not change the history it was given", () => {
    const before = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    const snapshot = JSON.stringify(before);
    updateHistory(before, run([job({ updatedAt: "2025-05-01T00:00:00Z" })]), "2025-06-02");
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it("is idempotent when run twice on the same day", () => {
    const once = updateHistory(emptyHistory(), run([job({ updatedAt: "2025-05-01T00:00:00Z" })]), "2025-06-01");
    const twice = updateHistory(once, run([job({ updatedAt: "2025-05-01T00:00:00Z" })]), "2025-06-01");
    expect(twice).toEqual(once);
  });
});

describe("carryForwardFirstPublished", () => {
  it("fills a null firstPublished from history", () => {
    let h = updateHistory(emptyHistory(), run([job({ firstPublished: "2025-03-03T14:00:00.000Z" })]), "2025-06-01");
    h = updateHistory(h, run([job()]), "2025-06-02");
    const [out] = carryForwardFirstPublished([job()], h);
    expect(out?.firstPublished).toBe("2025-03-03T00:00:00.000Z");
  });

  it("keeps a firstPublished the job already has", () => {
    const h = updateHistory(emptyHistory(), run([job({ firstPublished: "2025-03-03T14:00:00.000Z" })]), "2025-06-01");
    const [out] = carryForwardFirstPublished([job({ firstPublished: "2025-04-04T00:00:00.000Z" })], h);
    expect(out?.firstPublished).toBe("2025-04-04T00:00:00.000Z");
  });

  it("leaves a job with no history, or no known date, as null", () => {
    const h = updateHistory(emptyHistory(), run([job()]), "2025-06-01");
    expect(carryForwardFirstPublished([job()], h)[0]?.firstPublished).toBeNull();
    expect(carryForwardFirstPublished([job({ uid: "greenhouse:Acme:99" })], h)[0]?.firstPublished).toBeNull();
  });
});
