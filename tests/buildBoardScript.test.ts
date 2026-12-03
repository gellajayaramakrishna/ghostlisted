import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { emptyHistory, updateHistory } from "../collector/history";
import { writeHistory, writeSnapshot } from "../collector/snapshot";
import type { Job } from "../collector/types";
import { buildBoardFiles } from "../scripts/build-board";

const TODAY = "2025-06-01";
let dataDir: string;
let outDir: string;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "ghostlisted-bb-data-"));
  outDir = await mkdtemp(path.join(tmpdir(), "ghostlisted-bb-out-"));
});

const job = (id: string): Job => ({
  uid: `lever:Acme:${id}`,
  company: "Acme",
  ats: "lever",
  title: "Engineer",
  location: "Remote",
  url: `https://example.com/${id}`,
  descriptionText: "A long description that must never be copied into the board output.",
  requisitionKey: null,
  firstPublished: null,
  updatedAt: null,
  fetchedAt: `${TODAY}T06:00:00.000Z`,
});

async function seed(jobs: Job[]) {
  await writeSnapshot(TODAY, jobs, dataDir);
  await writeHistory(updateHistory(emptyHistory(), [{ company: "Acme", jobs }], TODAY), dataDir);
}

describe("buildBoardFiles (requirements 1.2, 1.8, 1.10)", () => {
  it("writes board.json and stats.json from the latest snapshot", async () => {
    await seed([job("a"), job("b")]);
    const result = await buildBoardFiles({ dataDir, outDir });
    expect(result).toMatchObject({ date: TODAY, jobs: 2, skipped: 0 });

    const board = JSON.parse(await readFile(path.join(outDir, "board.json"), "utf8")) as { jobs: { uid: string }[] };
    const stats = JSON.parse(await readFile(path.join(outDir, "stats.json"), "utf8")) as { totals: { jobs: number } };
    expect(board.jobs.map((j) => j.uid)).toEqual(["lever:Acme:a", "lever:Acme:b"]);
    expect(stats.totals.jobs).toBe(2);
    expect(await readFile(path.join(outDir, "board.json"), "utf8")).not.toContain("never be copied");
    expect((await readdir(outDir)).sort()).toEqual(["board.json", "stats.json"]);
  });

  it("fails clearly with no snapshot, and writes nothing", async () => {
    await expect(buildBoardFiles({ dataDir, outDir })).rejects.toThrow(/No snapshot found/);
    expect(await readdir(outDir)).toEqual([]);
  });

  it("fails clearly with no history, and leaves existing output unchanged", async () => {
    await writeSnapshot(TODAY, [job("a")], dataDir);
    await writeFile(path.join(outDir, "board.json"), "OLD BOARD");
    await expect(buildBoardFiles({ dataDir, outDir })).rejects.toThrow(/history\.json is missing or empty/);
    expect(await readFile(path.join(outDir, "board.json"), "utf8")).toBe("OLD BOARD");
  });

  it("fails when board.json is over the size limit, and leaves existing output unchanged", async () => {
    await seed([job("a")]);
    await writeFile(path.join(outDir, "board.json"), "OLD BOARD");
    await writeFile(path.join(outDir, "stats.json"), "OLD STATS");
    await expect(buildBoardFiles({ dataDir, outDir, maxBytes: 100 })).rejects.toThrow(/over the .* limit/);
    expect(await readFile(path.join(outDir, "board.json"), "utf8")).toBe("OLD BOARD");
    expect(await readFile(path.join(outDir, "stats.json"), "utf8")).toBe("OLD STATS");
  });

  it("uses the newest snapshot when there are several", async () => {
    await seed([job("a")]);
    await writeSnapshot("2025-05-01", [job("old")], dataDir);
    const result = await buildBoardFiles({ dataDir, outDir });
    expect(result.date).toBe(TODAY);
  });

  it("logs the size and snapshot date", async () => {
    await seed([job("a")]);
    const lines: string[] = [];
    await buildBoardFiles({ dataDir, outDir, log: (m) => lines.push(m) });
    expect(lines.join("\n")).toMatch(/board\.json: 1 jobs, [\d.]+ MB \(snapshot 2025-06-01/);
  });
});
