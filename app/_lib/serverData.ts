// Build-time readers for the generated files. Used only by server components,
// which run during `next build`. Never import this from a client component.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Board, Stats } from "../../board/types";

let stats: Stats | null = null;
let board: Board | null = null;

function readJson<T>(name: string): T {
  const file = path.join(process.cwd(), "public", name);
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read public/${name}. Run "npm run build:board" first. (${reason})`);
  }
}

export function readStats(): Stats {
  return (stats ??= readJson<Stats>("stats.json"));
}

/** The whole board is large, so it is parsed once per process. */
export function readBoard(): Board {
  return (board ??= readJson<Board>("board.json"));
}
