import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadData, resolveSource } from "../mcp/load";

const board = { generatedFor: "2026-12-01", jobs: [] };
const stats = { generatedFor: "2026-12-01", totals: {}, companies: [] };

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "ghostlisted-load-"));
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(dir, { recursive: true, force: true });
});

function expectError(result: Awaited<ReturnType<typeof loadData>>) {
  expect("error" in result).toBe(true);
  const message = "error" in result ? result.error : "";
  expect(message).toContain("npm run build:board");
  expect(message).toContain("GHOSTLISTED_DATA");
  return message;
}

describe("loadData from a folder", () => {
  it("loads board and stats", async () => {
    await writeFile(path.join(dir, "board.json"), JSON.stringify(board));
    await writeFile(path.join(dir, "stats.json"), JSON.stringify(stats));
    expect(await loadData(dir)).toEqual({ board, stats });
  });

  it("returns an error for a missing folder", async () => {
    expectError(await loadData(path.join(dir, "nope")));
  });

  it("returns an error naming the missing file", async () => {
    await writeFile(path.join(dir, "board.json"), JSON.stringify(board));
    expect(expectError(await loadData(dir))).toContain("stats.json");
  });

  it("returns an error for invalid JSON", async () => {
    await writeFile(path.join(dir, "board.json"), "{not json");
    await writeFile(path.join(dir, "stats.json"), JSON.stringify(stats));
    expect(expectError(await loadData(dir))).toContain("board.json");
  });

  it("returns an error for an unexpected shape", async () => {
    await writeFile(path.join(dir, "board.json"), JSON.stringify({ jobs: "x" }));
    await writeFile(path.join(dir, "stats.json"), JSON.stringify(stats));
    expectError(await loadData(dir));
  });
});

describe("loadData from an http(s) base URL", () => {
  it("fetches both files, ignoring a trailing slash", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const body = url.endsWith("board.json") ? board : stats;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadData("https://example.test/data/")).toEqual({ board, stats });
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/data/board.json");
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/data/stats.json");
  });

  it("returns an error on a non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 404 })));
    expect(expectError(await loadData("http://example.test"))).toContain("404");
  });

  it("returns an error when fetch throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    expect(expectError(await loadData("https://example.test"))).toContain("network down");
  });
});

describe("resolveSource", () => {
  it("uses GHOSTLISTED_DATA when set", () => {
    expect(resolveSource({ GHOSTLISTED_DATA: " https://x.test " }, "/app")).toBe("https://x.test");
  });

  it("defaults to public/ under the working directory", () => {
    expect(resolveSource({}, "/app")).toBe(path.join("/app", "public"));
    expect(resolveSource({ GHOSTLISTED_DATA: "  " }, "/app")).toBe(path.join("/app", "public"));
  });
});
