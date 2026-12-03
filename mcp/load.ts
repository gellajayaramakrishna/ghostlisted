// Loads the generated board.json and stats.json for the MCP server, from a local
// folder or an http(s) base URL. Never throws: failures come back as { error }.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Board, Stats } from "../board/types";

export const DATA_ENV = "GHOSTLISTED_DATA";
export const DEFAULT_DATA_DIR = "public";

export type LoadResult = { board: Board; stats: Stats } | { error: string };

const FIX_HINT = `Run "npm run build:board" or set ${DATA_ENV} to a data folder or an http(s) base URL.`;

/** The configured data source: GHOSTLISTED_DATA if set and non-empty, else the local public/ folder. */
export function resolveSource(env: Record<string, string | undefined>, cwd: string): string {
  const value = env[DATA_ENV]?.trim();
  return value ? value : path.join(cwd, DEFAULT_DATA_DIR);
}

function isHttp(source: string): boolean {
  return /^https?:\/\//i.test(source);
}

async function readText(source: string, name: string): Promise<string> {
  if (isHttp(source)) {
    const url = `${source.replace(/\/+$/, "")}/${name}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
    return response.text();
  }
  return readFile(path.join(source, name), "utf8");
}

async function readJson(source: string, name: string): Promise<unknown> {
  try {
    return JSON.parse(await readText(source, name));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read ${name} from ${source}: ${reason}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function loadData(source: string): Promise<LoadResult> {
  try {
    const board = await readJson(source, "board.json");
    const stats = await readJson(source, "stats.json");
    if (!isRecord(board) || !Array.isArray(board.jobs)) {
      throw new Error(`board.json from ${source} has an unexpected shape.`);
    }
    if (!isRecord(stats) || !Array.isArray(stats.companies)) {
      throw new Error(`stats.json from ${source} has an unexpected shape.`);
    }
    return { board: board as unknown as Board, stats: stats as unknown as Stats };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { error: `Ghostlisted data is not available. ${reason} ${FIX_HINT}` };
  }
}
