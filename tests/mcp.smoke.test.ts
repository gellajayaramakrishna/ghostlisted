import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { Board, Stats } from "../board/types";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JOB_URL = "https://boards.example.com/acme/jobs/a1";

const board: Board = {
  generatedFor: "2026-06-01",
  jobs: [
    {
      uid: "a1",
      company: "Acme",
      companySlug: "acme",
      ats: "greenhouse",
      title: "Backend Engineer",
      location: "Remote",
      url: JOB_URL,
      score: 70,
      state: "GHOST",
      signals: [{ id: "age", points: 70, evidence: "First seen 94 days ago" }],
      firstDate: "2026-02-27",
      firstDateSource: "first-seen",
      explanation: "First seen 94 days ago.",
      timeline: [{ date: "2026-02-27", kind: "first-seen", text: "First seen" }],
    },
  ],
};

const stats: Stats = {
  generatedFor: "2026-06-01",
  totals: { jobs: 1, alive: 0, fading: 0, ghost: 1, withSignals: 1 },
  companies: [
    { name: "Acme", slug: "acme", ats: "greenhouse", jobs: 1, alive: 0, fading: 0, ghost: 1, countChange: null },
  ],
};

describe("mcp server smoke test", () => {
  let dir: string;
  let client: Client;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "ghostlisted-mcp-"));
    await writeFile(path.join(dir, "board.json"), JSON.stringify(board));
    await writeFile(path.join(dir, "stats.json"), JSON.stringify(stats));
    const env: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v;
    env.GHOSTLISTED_DATA = dir;
    client = new Client({ name: "smoke-test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: path.join(root, "node_modules", ".bin", "tsx"),
        args: ["mcp/server.ts"],
        cwd: root,
        env,
        stderr: "ignore",
      }),
    );
  }, 60_000);

  afterAll(async () => {
    await client?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  }, 30_000);

  it("lists the four tools and answers check_job", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      ["check_job", "company_report", "find_live_jobs", "list_haunted"],
    );

    const result = await client.callTool({ name: "check_job", arguments: { url: `${JOB_URL}?utm=x` } });
    expect(result.isError).toBeFalsy();
    const content = result.content as { type: string; text: string }[];
    const text = content[0]!.text;
    expect(text).toContain("Acme");
    expect(text).toContain("Backend Engineer");
    expect(text).toContain("GHOST");
    expect(text).toContain(JOB_URL);
  }, 60_000);
});
