import { mkdir, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { SNAPSHOT_RETENTION, pruneSnapshots } from "../collector/snapshot";

let dir: string;
let snaps: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "ghostlisted-prune-"));
  snaps = path.join(dir, "snapshots");
  await mkdir(snaps);
});

const day = (n: number) => `2025-01-${String(n).padStart(2, "0")}`;
async function create(...names: string[]) {
  for (const name of names) await writeFile(path.join(snaps, name), "x");
}
const list = async () => (await readdir(snaps)).sort();

describe("pruneSnapshots (requirement 2.12)", () => {
  it("keeps 30 by default", () => {
    expect(SNAPSHOT_RETENTION).toBe(30);
  });

  it("deletes everything older than the newest N dates", async () => {
    await create(...[1, 2, 3, 4, 5].map((n) => `${day(n)}.json.gz`));
    const deleted = await pruneSnapshots(dir, 3);
    expect(deleted).toEqual([`${day(1)}.json.gz`, `${day(2)}.json.gz`]);
    expect(await list()).toEqual([`${day(3)}.json.gz`, `${day(4)}.json.gz`, `${day(5)}.json.gz`]);
  });

  it("deletes nothing when there are N or fewer snapshots", async () => {
    await create(`${day(1)}.json.gz`, `${day(2)}.json.gz`);
    expect(await pruneSnapshots(dir, 2)).toEqual([]);
    expect(await list()).toHaveLength(2);
  });

  it("counts a date once even if it has both a .json and a .json.gz file", async () => {
    await create(`${day(1)}.json`, `${day(1)}.json.gz`, `${day(2)}.json.gz`, `${day(3)}.json.gz`);
    const deleted = await pruneSnapshots(dir, 2);
    expect(deleted).toEqual([`${day(1)}.json`, `${day(1)}.json.gz`]);
  });

  it("never deletes the protected date, even if it is old", async () => {
    await create(...[1, 2, 3].map((n) => `${day(n)}.json.gz`));
    await pruneSnapshots(dir, 1, day(1));
    expect(await list()).toEqual([`${day(1)}.json.gz`, `${day(3)}.json.gz`]);
  });

  it("ignores files that are not snapshots", async () => {
    await create(`${day(1)}.json.gz`, `${day(2)}.json.gz`, ".gitkeep", "notes.txt", `${day(1)}.json.gz.tmp`);
    await pruneSnapshots(dir, 1);
    expect(await list()).toEqual([".gitkeep", `${day(1)}.json.gz.tmp`, `${day(2)}.json.gz`, "notes.txt"]);
  });

  it("does not touch files outside the snapshots folder", async () => {
    await writeFile(path.join(dir, "history.json"), "{}");
    await create(`${day(1)}.json.gz`, `${day(2)}.json.gz`);
    await pruneSnapshots(dir, 1);
    expect(await readdir(dir)).toContain("history.json");
  });

  it("always keeps at least one snapshot, even for keep = 0", async () => {
    await create(`${day(1)}.json.gz`, `${day(2)}.json.gz`);
    await pruneSnapshots(dir, 0);
    expect(await list()).toEqual([`${day(2)}.json.gz`]);
  });

  it("returns an empty list when the folder does not exist", async () => {
    expect(await pruneSnapshots(path.join(dir, "missing"))).toEqual([]);
  });
});
