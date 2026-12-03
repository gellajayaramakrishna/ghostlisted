import { createHash } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
import { fetchAshby, ashbyUrl } from "../collector/fetchers/ashby";
import {
  fetchGreenhouse,
  fetchGreenhouseDetail,
  greenhouseDetailUrl,
  greenhouseJobId,
  greenhouseListUrl,
} from "../collector/fetchers/greenhouse";
import { fetchLever, leverUrl } from "../collector/fetchers/lever";
import type { Company } from "../collector/types";
import { loadFixture } from "./loadFixture";

const FETCHED_AT = "2025-06-01T06:00:00.000Z";

/** A getJson stub that returns a fixture and records the requested URLs. */
function stub(fixture: string) {
  const urls: string[] = [];
  const getJson = vi.fn(async (url: string) => {
    urls.push(url);
    return loadFixture(fixture);
  });
  return { getJson, urls };
}

describe("Lever fetcher", () => {
  const company: Company = { name: "Acme", ats: "lever", token: "acme" };

  it("requests the postings URL once", async () => {
    const { getJson, urls } = stub("lever-postings.json");
    await fetchLever(company, getJson, FETCHED_AT);
    expect(urls).toEqual(["https://api.lever.co/v0/postings/acme?mode=json"]);
    expect(leverUrl("acme")).toBe(urls[0]);
  });

  it("normalizes a posting with createdAt (requirements 1.3, 1.5, 1.6)", async () => {
    const jobs = await fetchLever(company, stub("lever-postings.json").getJson, FETCHED_AT);
    expect(jobs[0]).toEqual({
      uid: "lever:Acme:a1b2c3d4",
      company: "Acme",
      ats: "lever",
      title: "Backend Engineer",
      location: "Berlin",
      url: "https://jobs.lever.co/acme/a1b2c3d4",
      descriptionText: "Build the API.\nJoin our talent community.",
      requisitionKey: null,
      firstPublished: "2023-11-14T22:13:20.000Z",
      updatedAt: null,
      fetchedAt: FETCHED_AT,
    });
  });

  it("sets firstPublished to null when createdAt is missing or null", async () => {
    const jobs = await fetchLever(company, stub("lever-postings.json").getJson, FETCHED_AT);
    expect(jobs[1]?.firstPublished).toBeNull();
    expect(jobs[2]?.firstPublished).toBeNull();
  });

  it("uses an empty location when categories has none", async () => {
    const jobs = await fetchLever(company, stub("lever-postings.json").getJson, FETCHED_AT);
    expect(jobs[1]?.location).toBe("");
    expect(jobs[2]?.location).toBe("");
  });

  it("skips postings without an id", async () => {
    const jobs = await fetchLever(company, stub("lever-postings.json").getJson, FETCHED_AT);
    expect(jobs).toHaveLength(3);
  });

  it("throws on a non-array response so the company is skipped, not recorded as empty", async () => {
    await expect(
      fetchLever(company, async () => ({ error: "nope" }), FETCHED_AT),
    ).rejects.toThrow(/expected an array/);
  });

  it("returns an empty list for an empty board", async () => {
    await expect(fetchLever(company, async () => [], FETCHED_AT)).resolves.toEqual([]);
  });
});

describe("Ashby fetcher", () => {
  const company: Company = { name: "Acme", ats: "ashby", token: "acme" };
  const idFor = (url: string) => createHash("sha256").update(url).digest("hex").slice(0, 16);

  it("requests the job-board URL once", async () => {
    const { getJson, urls } = stub("ashby-board.json");
    await fetchAshby(company, getJson, FETCHED_AT);
    expect(urls).toEqual(["https://api.ashbyhq.com/posting-api/job-board/acme"]);
    expect(ashbyUrl("acme")).toBe(urls[0]);
  });

  it("normalizes a posting and maps publishedAt to firstPublished (requirement 1.6)", async () => {
    const jobs = await fetchAshby(company, stub("ashby-board.json").getJson, FETCHED_AT);
    const url = "https://jobs.ashbyhq.com/acme/11111111-aaaa";
    expect(jobs[0]).toEqual({
      uid: `ashby:Acme:${idFor(url)}`,
      company: "Acme",
      ats: "ashby",
      title: "Staff Engineer",
      location: "London",
      url,
      descriptionText: "Lead the platform team.",
      requisitionKey: null,
      firstPublished: "2025-02-10T08:00:00.000Z",
      updatedAt: null,
      fetchedAt: FETCHED_AT,
    });
  });

  it("builds the id from a hash of jobUrl (requirement 1.4)", async () => {
    const jobs = await fetchAshby(company, stub("ashby-board.json").getJson, FETCHED_AT);
    const ids = jobs.map((j) => j.uid);
    expect(ids[1]).toBe(`ashby:Acme:${idFor("https://jobs.ashbyhq.com/acme/22222222-bbbb")}`);
    expect(new Set(ids).size).toBe(ids.length);

    const again = await fetchAshby(company, stub("ashby-board.json").getJson, FETCHED_AT);
    expect(again.map((j) => j.uid)).toEqual(ids);
  });

  it("sets firstPublished to null when publishedAt is missing or not a date", async () => {
    const jobs = await fetchAshby(company, stub("ashby-board.json").getJson, FETCHED_AT);
    expect(jobs[1]?.firstPublished).toBeNull();
    expect(jobs[2]?.firstPublished).toBeNull();
  });

  it("skips postings without a jobUrl", async () => {
    const jobs = await fetchAshby(company, stub("ashby-board.json").getJson, FETCHED_AT);
    expect(jobs).toHaveLength(3);
  });

  it("throws when the response has no jobs array", async () => {
    await expect(fetchAshby(company, async () => ({}), FETCHED_AT)).rejects.toThrow(/jobs/);
    await expect(fetchAshby(company, async () => [], FETCHED_AT)).rejects.toThrow(/jobs/);
  });
});

describe("Greenhouse fetcher", () => {
  const company: Company = { name: "Acme", ats: "greenhouse", token: "acme" };

  it("requests only the list URL, with content=true, and no detail URLs", async () => {
    const { getJson, urls } = stub("greenhouse-jobs.json");
    await fetchGreenhouse(company, getJson, FETCHED_AT);
    expect(urls).toEqual(["https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true"]);
    expect(greenhouseListUrl("acme")).toBe(urls[0]);
  });

  it("normalizes a job (requirements 1.3, 1.5, 1.6)", async () => {
    const jobs = await fetchGreenhouse(company, stub("greenhouse-jobs.json").getJson, FETCHED_AT);
    expect(jobs[0]).toEqual({
      uid: "greenhouse:Acme:4001",
      company: "Acme",
      ats: "greenhouse",
      title: "Senior Engineer",
      location: "Remote - US",
      url: "https://boards.greenhouse.io/acme/jobs/4001",
      descriptionText: "Build & ship things. Join our talent pipeline",
      requisitionKey: "9001",
      firstPublished: null,
      updatedAt: "2025-05-20T10:15:30-04:00",
      fetchedAt: FETCHED_AT,
    });
  });

  it("handles null internal_job_id, location and updated_at", async () => {
    const jobs = await fetchGreenhouse(company, stub("greenhouse-jobs.json").getJson, FETCHED_AT);
    expect(jobs[1]).toMatchObject({
      uid: "greenhouse:Acme:4002",
      location: "",
      requisitionKey: null,
      updatedAt: null,
      descriptionText: "",
    });
  });

  it("skips jobs without an id", async () => {
    const jobs = await fetchGreenhouse(company, stub("greenhouse-jobs.json").getJson, FETCHED_AT);
    expect(jobs).toHaveLength(2);
  });

  it("throws when the response has no jobs array", async () => {
    await expect(fetchGreenhouse(company, async () => ({}), FETCHED_AT)).rejects.toThrow(/jobs/);
  });

  it("reads the job id back from a uid", () => {
    expect(greenhouseJobId("greenhouse:Acme:4001")).toBe("4001");
    expect(greenhouseJobId("greenhouse:Acme: Co:4001")).toBe("4001");
  });
});

describe("Greenhouse detail fetch (requirement 1.7)", () => {
  const company: Company = { name: "Acme", ats: "greenhouse", token: "acme" };

  it("requests the single-job URL and returns first_published as UTC ISO", async () => {
    const { getJson, urls } = stub("greenhouse-job-detail.json");
    const result = await fetchGreenhouseDetail(company, "4001", getJson);
    expect(urls).toEqual(["https://boards-api.greenhouse.io/v1/boards/acme/jobs/4001"]);
    expect(greenhouseDetailUrl("acme", "4001")).toBe(urls[0]);
    expect(result).toBe("2025-03-03T14:00:00.000Z");
  });

  it("returns null when first_published is absent", async () => {
    await expect(fetchGreenhouseDetail(company, "1", async () => ({ id: 1 }))).resolves.toBeNull();
  });

  it("throws on a malformed response", async () => {
    await expect(fetchGreenhouseDetail(company, "1", async () => "oops")).rejects.toThrow();
  });
});
