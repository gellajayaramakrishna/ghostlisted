// Build public/board.json and public/stats.json from the latest snapshot and history.
// Usage: npm run build:board   (npm run build runs it before next build)
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildBoard } from "../board/buildBoard";
import { DATA_DIR, latestSnapshotDate, readCompanies, readHistory, readSnapshot } from "../collector/snapshot";

export const PUBLIC_DIR = fileURLToPath(new URL("../public", import.meta.url));

/** board.json is downloaded by every visitor. Fail the build before it gets this big. */
export const MAX_BOARD_BYTES = 15 * 1024 * 1024;

export type BuildFilesOptions = {
  dataDir?: string;
  outDir?: string;
  maxBytes?: number;
  log?: (message: string) => void;
};

export type BuildFilesResult = { date: string; jobs: number; skipped: number; boardBytes: number; ms: number };

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

/**
 * Read data, build the board, and write both files. Everything is checked before
 * anything is written, and files go through a temp file and rename, so a failed
 * build leaves the existing output unchanged.
 */
export async function buildBoardFiles(options: BuildFilesOptions = {}): Promise<BuildFilesResult> {
  const { dataDir = DATA_DIR, outDir = PUBLIC_DIR, maxBytes = MAX_BOARD_BYTES } = options;
  const log = options.log ?? (() => {});
  const started = Date.now();

  const date = await latestSnapshotDate(dataDir);
  if (date === null) throw new Error("No snapshot found in data/snapshots. Run npm run collect first.");
  const history = await readHistory(dataDir);
  if (Object.keys(history.jobs).length === 0) {
    throw new Error("data/history.json is missing or empty. Run npm run collect first.");
  }
  const snapshot = await readSnapshot(date, dataDir);

  // Display names are optional. Without companies.json every name falls back to `name`.
  const companies = await readCompanies(dataDir).catch(() => []);
  const { board, stats, skipped } = buildBoard({ history, jobs: snapshot.jobs, today: date, companies });
  const boardJson = JSON.stringify(board);
  const statsJson = JSON.stringify(stats);
  const boardBytes = Buffer.byteLength(boardJson, "utf8");
  if (boardBytes > maxBytes) {
    throw new Error(`board.json is ${mb(boardBytes)}, over the ${mb(maxBytes)} limit. Nothing was written.`);
  }

  await mkdir(outDir, { recursive: true });
  const files = [
    ["board.json", boardJson],
    ["stats.json", statsJson],
  ] as const;
  for (const [name, json] of files) await writeFile(path.join(outDir, `${name}.tmp`), json, "utf8");
  for (const [name] of files) await rename(path.join(outDir, `${name}.tmp`), path.join(outDir, name));

  const ms = Date.now() - started;
  log(`board.json: ${board.jobs.length} jobs, ${mb(boardBytes)} (snapshot ${date}, ${skipped} skipped, ${ms} ms)`);
  return { date, jobs: board.jobs.length, skipped, boardBytes, ms };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildBoardFiles({ log: (message) => console.log(message) }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
