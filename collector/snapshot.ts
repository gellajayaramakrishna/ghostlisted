import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { matchEvergreenPhrases } from "../scoring/signals/evergreen";
import { hashText } from "./hash";
import { emptyHistory } from "./history";
import type { Company, History, Job, PendingDetail, SnapshotJob } from "./types";

/** Default data directory: <repo>/data. */
export const DATA_DIR = fileURLToPath(new URL("../data", import.meta.url));

export type Snapshot = { date: string; jobs: SnapshotJob[] };

/** Snapshots kept on disk. Older ones are deleted at the end of a run. */
export const SNAPSHOT_RETENTION = 30;

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const ATS_VALUES = ["greenhouse", "lever", "ashby"];
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate the parsed contents of data/companies.json. Throws with the bad entry's index. */
export function parseCompanies(value: unknown): Company[] {
  if (!Array.isArray(value)) throw new Error("companies.json must be an array");
  return value.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.name !== "string" ||
      item.name.trim() === "" ||
      typeof item.token !== "string" ||
      item.token.trim() === "" ||
      typeof item.ats !== "string" ||
      !ATS_VALUES.includes(item.ats)
    ) {
      throw new Error(
        `companies.json entry ${index} must be { name, ats: "greenhouse"|"lever"|"ashby", token }`,
      );
    }
    if (item.displayName !== undefined && (typeof item.displayName !== "string" || item.displayName.trim() === "")) {
      throw new Error(`companies.json entry ${index} has an empty or non-string displayName`);
    }
    const company: Company = { name: item.name, ats: item.ats as Company["ats"], token: item.token };
    if (typeof item.displayName === "string") company.displayName = item.displayName;
    return company;
  });
}

function parseHistory(value: unknown): History {
  if (!isRecord(value) || !isRecord(value.jobs) || !isRecord(value.companyCounts)) {
    throw new Error("history.json must be { jobs: {...}, companyCounts: {...} }");
  }
  return value as unknown as History;
}

function parsePending(value: unknown): PendingDetail[] {
  if (
    !Array.isArray(value) ||
    !value.every(
      (item) =>
        isRecord(item) &&
        typeof item.uid === "string" &&
        typeof item.token === "string" &&
        typeof item.jobId === "string",
    )
  ) {
    throw new Error("pending-details.json must be an array of { uid, token, jobId }");
  }
  return value as PendingDetail[];
}

async function readJson(file: string): Promise<unknown | undefined> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as unknown;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

/**
 * Write via a temporary file and rename, so a crash never leaves half a file.
 * `pretty` indents with 2 spaces (small hand-edited files). Otherwise the JSON
 * is minified onto one line (snapshots and history, which are large).
 */
async function writeJson(file: string, value: unknown, pretty = true): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, `${pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value)}\n`, "utf8");
  await rename(temp, file);
}

export async function readCompanies(dataDir = DATA_DIR): Promise<Company[]> {
  const value = await readJson(path.join(dataDir, "companies.json"));
  if (value === undefined) throw new Error(`Missing ${path.join(dataDir, "companies.json")}`);
  return parseCompanies(value);
}

export async function writeCompanies(companies: Company[], dataDir = DATA_DIR): Promise<void> {
  await writeJson(path.join(dataDir, "companies.json"), companies);
}

/** A missing history.json means a first run. */
export async function readHistory(dataDir = DATA_DIR): Promise<History> {
  const value = await readJson(path.join(dataDir, "history.json"));
  return value === undefined ? emptyHistory() : parseHistory(value);
}

export async function writeHistory(history: History, dataDir = DATA_DIR): Promise<void> {
  await writeJson(path.join(dataDir, "history.json"), history, false);
}

/** A missing pending-details.json means an empty queue. */
export async function readPending(dataDir = DATA_DIR): Promise<PendingDetail[]> {
  const value = await readJson(path.join(dataDir, "pending-details.json"));
  return value === undefined ? [] : parsePending(value);
}

export async function writePending(queue: PendingDetail[], dataDir = DATA_DIR): Promise<void> {
  await writeJson(path.join(dataDir, "pending-details.json"), queue);
}

/** Drop the description text, keeping its hash and the EVERGREEN phrases found in it. */
export function toSnapshotJob(job: Job): SnapshotJob {
  const { descriptionText, ...rest } = job;
  return {
    ...rest,
    descriptionHash: hashText(descriptionText),
    evergreenPhrases: matchEvergreenPhrases(descriptionText),
  };
}

export { toScoringJob } from "./snapshotJob";

function snapshotPath(dataDir: string, date: string): string {
  if (!DAY_PATTERN.test(date)) throw new Error(`Invalid snapshot date: ${date}`);
  return path.join(dataDir, "snapshots", `${date}.json.gz`);
}

/**
 * Write data/snapshots/YYYY-MM-DD.json.gz: minified JSON, gzipped, jobs sorted
 * by uid so diffs stay small. Jobs are slimmed here, so callers pass full jobs.
 */
export async function writeSnapshot(date: string, jobs: Job[], dataDir = DATA_DIR): Promise<string> {
  const file = snapshotPath(dataDir, date);
  const sorted = jobs
    .map(toSnapshotJob)
    .sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  const snapshot: Snapshot = { date, jobs: sorted };

  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, await gzipAsync(Buffer.from(`${JSON.stringify(snapshot)}\n`, "utf8"), { level: 9 }));
  await rename(temp, file);
  return file;
}

/** The only way to read a snapshot. Decompresses data/snapshots/YYYY-MM-DD.json.gz. */
export async function readSnapshot(date: string, dataDir = DATA_DIR): Promise<Snapshot> {
  const file = snapshotPath(dataDir, date);
  let compressed: Buffer;
  try {
    compressed = await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`Missing snapshot for ${date}`);
    throw error;
  }
  const value: unknown = JSON.parse((await gunzipAsync(compressed)).toString("utf8"));
  if (!isRecord(value) || typeof value.date !== "string" || !Array.isArray(value.jobs)) {
    throw new Error(`Snapshot ${date} must be { date, jobs: [...] }`);
  }
  return value as unknown as Snapshot;
}

const SNAPSHOT_FILE = /^(\d{4}-\d{2}-\d{2})\.json(\.gz)?$/;

/**
 * Delete snapshot files older than the newest `keep` snapshot dates.
 * `protectDate` (the snapshot just written) is never deleted. Files that are not
 * snapshots, including history.json, are never touched. Returns deleted file names.
 */
export async function pruneSnapshots(
  dataDir = DATA_DIR,
  keep = SNAPSHOT_RETENTION,
  protectDate?: string,
): Promise<string[]> {
  const dir = path.join(dataDir, "snapshots");
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  const filesByDate = new Map<string, string[]>();
  for (const name of names) {
    const match = SNAPSHOT_FILE.exec(name);
    if (!match) continue;
    const date = match[1]!;
    filesByDate.set(date, [...(filesByDate.get(date) ?? []), name]);
  }

  const newestFirst = [...filesByDate.keys()].sort().reverse();
  const keepDates = new Set(newestFirst.slice(0, Math.max(1, keep)));
  if (protectDate) keepDates.add(protectDate);

  const deleted: string[] = [];
  for (const date of newestFirst) {
    if (keepDates.has(date)) continue;
    for (const name of filesByDate.get(date) ?? []) {
      await rm(path.join(dir, name));
      deleted.push(name);
    }
  }
  return deleted.sort();
}

/** The newest snapshot date on disk, or null when there are none. */
export async function latestSnapshotDate(dataDir = DATA_DIR): Promise<string | null> {
  let names: string[];
  try {
    names = await readdir(path.join(dataDir, "snapshots"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const dates = names.map((n) => /^(\d{4}-\d{2}-\d{2})\.json\.gz$/.exec(n)?.[1]).filter((d): d is string => d !== undefined);
  return dates.sort().at(-1) ?? null;
}
