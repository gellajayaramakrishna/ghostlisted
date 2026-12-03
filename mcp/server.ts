// Ghostlisted MCP server (stdio). Query logic lives in queries.ts; this file only wires tools.
// stdout belongs to the MCP transport, so all logs go to stderr.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import type { Board, Stats } from "../board/types";
import { loadData, resolveSource } from "./load";
import {
  checkJob,
  companyReport,
  findLiveJobs,
  listHaunted,
  renderResult,
  type QueryResult,
} from "./queries";

type ToolReply = { content: { type: "text"; text: string }[]; isError?: boolean };

function reply<T>(result: QueryResult<T>): ToolReply {
  const reply: ToolReply = { content: [{ type: "text", text: renderResult(result) }] };
  if (!result.ok) reply.isError = true;
  return reply;
}

function errorReply(message: string): ToolReply {
  return reply({ ok: false, error: message });
}

async function main(): Promise<void> {
  const source = resolveSource(process.env, process.cwd());
  const loaded = await loadData(source);
  let data: { board: Board; stats: Stats } | null = null;
  let loadError = "";
  if ("error" in loaded) {
    loadError = loaded.error;
    console.error(`[ghostlisted] ${loadError}`);
  } else {
    data = loaded;
    console.error(`[ghostlisted] Loaded ${loaded.board.jobs.length} jobs from ${source}`);
  }

  /** Runs a query, or returns the load error when data is unavailable. */
  const run = (fn: (board: Board, stats: Stats) => ToolReply): ToolReply =>
    data ? fn(data.board, data.stats) : errorReply(loadError);

  const server = new McpServer({ name: "ghostlisted", version: "0.1.0" });

  server.registerTool(
    "check_job",
    {
      description:
        "Check whether a job posting shows stale signals. Give a posting url, or a title (optionally with a company). Returns evidence, not verdicts.",
      inputSchema: {
        url: z.string().optional().describe("Posting URL; query string, hash and trailing slash are ignored"),
        company: z.string().optional().describe("Company name or slug (used with title)"),
        title: z.string().optional().describe("Words that appear in the job title"),
      },
    },
    (input) => run((board) => reply(checkJob(board, input))),
  );

  server.registerTool(
    "list_haunted",
    {
      description: "List postings with stale signals (ghost or fading), highest score first.",
      inputSchema: {
        company: z.string().optional().describe("Limit to one company (name or slug)"),
        state: z.enum(["GHOST", "FADING"]).optional().describe("Only this state"),
        limit: z.number().optional().describe("Max results, 1 to 50 (default 10)"),
      },
    },
    (input) => run((board) => reply(listHaunted(board, input))),
  );

  server.registerTool(
    "company_report",
    {
      description: "Summarize a company's postings: totals by state, share with stale signals, and top-scoring postings.",
      inputSchema: {
        company: z.string().describe("Company name or slug"),
      },
    },
    (input) => run((board, stats) => reply(companyReport(board, stats, input))),
  );

  server.registerTool(
    "find_live_jobs",
    {
      description: "Find alive (no stale signals) postings whose title contains every word of the query, newest first.",
      inputSchema: {
        query: z.string().describe("Words that must all appear in the job title"),
        location: z.string().optional().describe("Text the location must contain"),
        limit: z.number().optional().describe("Max results, 1 to 50 (default 10)"),
      },
    },
    (input) => run((board) => reply(findLiveJobs(board, input))),
  );

  await server.connect(new StdioServerTransport());
  console.error("[ghostlisted] MCP server ready on stdio");
}

main().catch((error) => {
  console.error("[ghostlisted] Fatal error:", error);
  process.exit(1);
});
