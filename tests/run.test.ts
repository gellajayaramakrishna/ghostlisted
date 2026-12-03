import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { greenhouseDetailUrl, greenhouseListUrl } from "../collector/fetchers/greenhouse";
import { leverUrl } from "../collector/fetchers/lever";
import { runCollection } from "../collector/run";
import { readHistory, readPending, readSnapshot, writeCompanies, writePending } from "../collector/snapshot";
import type { Company } from "../collector/types";
import { loadFixture } from "./loadFixture";

const GH: Company = { name: "Acme", ats: "greenhouse", token: "acme" };
const LV: Company = { name: "Beta", ats: "lever", token: "beta" };

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "ghostlisted-run-"));
});

/** Routes URLs to fixtures, records every request, and throws for URLs in `failing`. */
function router(failing: string[] = []) {
  const requested: string[] = [];
  const getJson = async (url: string): Promise<unknown> => {
    requested.push(url);
    if (failing.includes(url)) throw new Error("simulated failure after retries");
    if (url === greenhouseListUrl("acme")) return loadFixture("greenhouse-jobs.json");
    if (url === leverUrl("beta")) return loadFixture("lever-postings.json");
    if (url === greenhouseDetailUrl("acme", "4001")) return { first_published: "2025-03-03T09:00:00Z" };
    if (url === greenhouseDetailUrl("acme", "4002")) return { first_published: "2025-04-04T09:00:00Z" };
    throw new Error(`unexpected URL ${url}`);
  };
  return { getJson, requested };
}

const options = (getJson: (url: string) => Promise<unknown>, today: string, cap?: number) => ({
  dataDir: dir,
  today,
  fetchedAt: `${today}T06:00:00.000Z`,
  getJson,
  ...(cap === undefined ? {} : { cap }),
});

const snapshotJobs = async (day: string) => (await readSnapshot(day, dir)).jobs;

describe("runCollection", () => {
  it("writes the snapshot, history, counts and first_published for new Greenhouse jobs", async () => {
    await writeCompanies([GH, LV], dir);
    const { getJson, requested } = router();

    const summary = await runCollection(options(getJson, "2025-06-01"));

    expect(summary).toMatchObject({ companiesFetched: 2, companiesSkipped: [], jobCount: 5, detailsFetched: 2 });
    const jobs = await snapshotJobs("2025-06-01");
    expect(jobs).toHaveLength(5);
    for (const j of jobs) {
      expect(j).not.toHaveProperty("descriptionText");
      expect(j.descriptionHash).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(jobs.find((j) => j.uid === "lever:Beta:a1b2c3d4")?.evergreenPhrases).toEqual(["talent community"]);
    expect(jobs.find((j) => j.uid === "greenhouse:Acme:4001")?.firstPublished).toBe("2025-03-03T09:00:00.000Z");

    const history = await readHistory(dir);
    expect(history.companyCounts).toEqual({
      Acme: { "2025-06-01": 2 },
      Beta: { "2025-06-01": 3 },
    });
    expect(history.jobs["greenhouse:Acme:4001"]).toMatchObject({
      firstSeen: "2025-06-01",
      firstPublished: "2025-03-03",
      requisitionKey: "9001",
    });
    expect(requested.filter((u) => u.includes("/jobs/"))).toHaveLength(2);
    expect(await readPending(dir)).toEqual([]);
  });

  it("does not fetch details for known jobs, and carries firstPublished forward (1.8)", async () => {
    await writeCompanies([GH], dir);
    await runCollection(options(router().getJson, "2025-06-01"));

    const day2 = router();
    await runCollection(options(day2.getJson, "2025-06-02"));

    expect(day2.requested).toEqual([greenhouseListUrl("acme")]);
    const jobs = await snapshotJobs("2025-06-02");
    expect(jobs.find((j) => j.uid === "greenhouse:Acme:4001")?.firstPublished).toBe("2025-03-03T00:00:00.000Z");
    const history = await readHistory(dir);
    expect(history.jobs["greenhouse:Acme:4001"]).toMatchObject({ firstSeen: "2025-06-01", lastSeen: "2025-06-02" });
  });

  it("skips a failing company, keeps its history, and records no count for it (1.10, 1.11)", async () => {
    await writeCompanies([GH, LV], dir);
    await runCollection(options(router().getJson, "2025-06-01"));

    const day2 = router([leverUrl("beta")]);
    const summary = await runCollection(options(day2.getJson, "2025-06-02"));

    expect(summary.companiesSkipped).toEqual(["Beta"]);
    expect(summary.companiesFetched).toBe(1);
    const history = await readHistory(dir);
    expect(history.companyCounts.Beta).toEqual({ "2025-06-01": 3 });
    expect(history.companyCounts.Acme).toEqual({ "2025-06-01": 2, "2025-06-02": 2 });
    expect(history.jobs["lever:Beta:a1b2c3d4"]?.lastSeen).toBe("2025-06-01");
    expect((await snapshotJobs("2025-06-02")).every((j) => j.company === "Acme")).toBe(true);
  });

  it("throws and writes nothing when every company fails", async () => {
    await writeCompanies([GH], dir);
    const { getJson } = router([greenhouseListUrl("acme")]);
    await expect(runCollection(options(getJson, "2025-06-01"))).rejects.toThrow(/Nothing was written/);
    await expect(readFile(path.join(dir, "snapshots", "2025-06-01.json.gz"))).rejects.toThrow();
    expect(await readHistory(dir)).toEqual({ jobs: {}, companyCounts: {} });
  });

  it("queues jobs over the cap and fetches them first on the next run (1.12, 1.13)", async () => {
    await writeCompanies([GH], dir);
    const day1 = router();
    const first = await runCollection(options(day1.getJson, "2025-06-01", 1));

    expect(first.detailsFetched).toBe(1);
    expect(first.queueLength).toBe(1);
    expect(await readPending(dir)).toEqual([{ uid: "greenhouse:Acme:4002", token: "acme", jobId: "4002" }]);
    const jobs1 = await snapshotJobs("2025-06-01");
    expect(jobs1.find((j) => j.uid === "greenhouse:Acme:4002")?.firstPublished).toBeNull();

    const day2 = router();
    await runCollection(options(day2.getJson, "2025-06-02", 1));
    expect(day2.requested).toEqual([greenhouseListUrl("acme"), greenhouseDetailUrl("acme", "4002")]);
    expect(await readPending(dir)).toEqual([]);
    const history = await readHistory(dir);
    expect(history.jobs["greenhouse:Acme:4002"]?.firstPublished).toBe("2025-04-04");
  });

  it("keeps a job in the queue when its detail fetch fails (1.13)", async () => {
    await writeCompanies([GH], dir);
    const { getJson } = router([greenhouseDetailUrl("acme", "4001")]);
    const summary = await runCollection(options(getJson, "2025-06-01"));
    expect(summary).toMatchObject({ detailsFetched: 1, detailsFailed: 1 });
    expect(await readPending(dir)).toEqual([{ uid: "greenhouse:Acme:4001", token: "acme", jobId: "4001" }]);
  });

  it("drops a queued job that is no longer open (1.14)", async () => {
    await writeCompanies([GH], dir);
    await writePending([{ uid: "greenhouse:Acme:9999", token: "acme", jobId: "9999" }], dir);
    const { getJson, requested } = router();
    await runCollection(options(getJson, "2025-06-01"));
    expect(requested).not.toContain(greenhouseDetailUrl("acme", "9999"));
    expect(await readPending(dir)).toEqual([]);
  });

  it("keeps only the newest snapshots and never deletes the one just written (2.12)", async () => {
    await writeCompanies([GH], dir);
    for (const day of ["2025-06-01", "2025-06-02", "2025-06-03"]) {
      await runCollection({ ...options(router().getJson, day), keepSnapshots: 2 });
    }
    expect((await readdir(path.join(dir, "snapshots"))).sort()).toEqual(["2025-06-02.json.gz", "2025-06-03.json.gz"]);
  });

  it("reports how many old snapshots it deleted, and history is untouched by cleanup", async () => {
    await writeCompanies([GH], dir);
    await runCollection({ ...options(router().getJson, "2025-06-01"), keepSnapshots: 1 });
    const summary = await runCollection({ ...options(router().getJson, "2025-06-02"), keepSnapshots: 1 });
    expect(summary.snapshotsDeleted).toBe(1);
    const history = await readHistory(dir);
    expect(history.jobs["greenhouse:Acme:4001"]?.firstSeen).toBe("2025-06-01");
    expect(history.companyCounts.Acme).toEqual({ "2025-06-01": 2, "2025-06-02": 2 });
  });

  it("keeps queued jobs of a skipped Greenhouse company", async () => {
    await writeCompanies([GH, LV], dir);
    const queued = { uid: "greenhouse:Acme:4002", token: "acme", jobId: "4002" };
    await writePending([queued], dir);
    const { getJson, requested } = router([greenhouseListUrl("acme")]);
    await runCollection(options(getJson, "2025-06-01"));
    expect(requested).not.toContain(greenhouseDetailUrl("acme", "4002"));
    expect(await readPending(dir)).toEqual([queued]);
  });
});
