import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import {
  parseCompanies,
  readCompanies,
  readHistory,
  readPending,
  readSnapshot,
  writeCompanies,
  writeHistory,
  writePending,
  writeSnapshot,
} from "../collector/snapshot";
import { hashText } from "../collector/hash";
import type { Job, SnapshotJob } from "../collector/types";

/** Read a .json.gz file and return its decompressed text. */
const readGz = async (file: string) => gunzipSync(await readFile(file)).toString("utf8");

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "ghostlisted-"));
});

const job = (uid: string): Job => ({
  uid,
  company: "Acme",
  ats: "lever",
  title: "T",
  location: "",
  url: "u",
  descriptionText: "Join our talent pool. Full description text that must not be stored.",
  requisitionKey: null,
  firstPublished: null,
  updatedAt: null,
  fetchedAt: "2025-06-01T00:00:00.000Z",
});

describe("parseCompanies", () => {
  it("accepts a valid list", () => {
    const list = [{ name: "Acme", ats: "lever", token: "acme" }];
    expect(parseCompanies(list)).toEqual(list);
  });

  it.each([
    ["not an array", {}],
    ["unknown ats", [{ name: "A", ats: "workday", token: "a" }]],
    ["empty token", [{ name: "A", ats: "lever", token: " " }]],
    ["missing name", [{ ats: "lever", token: "a" }]],
  ])("rejects %s", (_label, value) => {
    expect(() => parseCompanies(value)).toThrow(/companies\.json/);
  });
});

describe("snapshot files", () => {
  it("reads a missing history as empty and a missing queue as empty", async () => {
    expect(await readHistory(dir)).toEqual({ jobs: {}, companyCounts: {} });
    expect(await readPending(dir)).toEqual([]);
  });

  it("throws when companies.json is missing", async () => {
    await expect(readCompanies(dir)).rejects.toThrow(/Missing/);
  });

  it("round-trips companies, history and the pending queue", async () => {
    const companies = [{ name: "Acme", ats: "ashby" as const, token: "acme" }];
    const history = { jobs: {}, companyCounts: { Acme: { "2025-06-01": 3 } } };
    const queue = [{ uid: "greenhouse:A:1", token: "a", jobId: "1" }];
    await writeCompanies(companies, dir);
    await writeHistory(history, dir);
    await writePending(queue, dir);
    expect(await readCompanies(dir)).toEqual(companies);
    expect(await readHistory(dir)).toEqual(history);
    expect(await readPending(dir)).toEqual(queue);
  });

  it("writes data/snapshots/YYYY-MM-DD.json with jobs sorted by uid", async () => {
    const file = await writeSnapshot("2025-06-01", [job("b"), job("a")], dir);
    expect(path.basename(file)).toBe("2025-06-01.json.gz");
    const parsed = JSON.parse(await readGz(file)) as { date: string; jobs: SnapshotJob[] };
    expect(parsed.date).toBe("2025-06-01");
    expect(parsed.jobs.map((j) => j.uid)).toEqual(["a", "b"]);
  });

  it("stores no description text, but keeps its hash and the evergreen phrases (2.1, 2.8)", async () => {
    const file = await writeSnapshot("2025-06-01", [job("a")], dir);
    const raw = await readGz(file);
    expect(raw).not.toContain("descriptionText");
    expect(raw).not.toContain("Full description text");
    const stored = (JSON.parse(raw) as { jobs: Record<string, unknown>[] }).jobs[0]!;
    expect(stored.descriptionHash).toBe(hashText(job("a").descriptionText));
    expect(stored.evergreenPhrases).toEqual(["talent pool"]);
    expect(stored.title).toBe("T");
  });

  it("writes the snapshot gzip-compressed (2.11)", async () => {
    const file = await writeSnapshot("2025-06-01", [job("a")], dir);
    const bytes = await readFile(file);
    expect([bytes[0], bytes[1]]).toEqual([0x1f, 0x8b]);
    expect(bytes.length).toBeLessThan((await readGz(file)).length);
  });

  it("writes snapshots minified on a single line before compression (2.9)", async () => {
    const file = await writeSnapshot("2025-06-01", [job("b"), job("a")], dir);
    const raw = await readGz(file);
    expect(raw.endsWith("\n")).toBe(true);
    expect(raw.slice(0, -1)).not.toContain("\n");
    expect(raw).not.toContain('": ');
  });

  it("writes history.json minified on a single line (2.9)", async () => {
    await writeHistory({ jobs: {}, companyCounts: { Acme: { "2025-06-01": 3 } } }, dir);
    const raw = await readFile(path.join(dir, "history.json"), "utf8");
    expect(raw).toBe('{"jobs":{},"companyCounts":{"Acme":{"2025-06-01":3}}}\n');
  });

  it("reads a snapshot back", async () => {
    await writeSnapshot("2025-06-01", [job("b"), job("a")], dir);
    const snapshot = await readSnapshot("2025-06-01", dir);
    expect(snapshot.date).toBe("2025-06-01");
    expect(snapshot.jobs.map((j) => j.uid)).toEqual(["a", "b"]);
    expect(snapshot.jobs[0]).toMatchObject({ company: "Acme", evergreenPhrases: ["talent pool"] });
    await expect(readSnapshot("2025-06-02", dir)).rejects.toThrow(/Missing snapshot/);
    await expect(readSnapshot("nope", dir)).rejects.toThrow(/Invalid snapshot date/);
  });

  it("keeps companies.json readable (indented)", async () => {
    await writeCompanies([{ name: "Acme", ats: "lever", token: "acme" }], dir);
    const raw = await readFile(path.join(dir, "companies.json"), "utf8");
    expect(raw).toContain("\n  ");
  });

  it("rejects an invalid snapshot date and leaves no temp files", async () => {
    await expect(writeSnapshot("../evil", [], dir)).rejects.toThrow(/Invalid snapshot date/);
    await writeSnapshot("2025-06-01", [], dir);
    expect(await readdir(path.join(dir, "snapshots"))).toEqual(["2025-06-01.json.gz"]);
  });
});
