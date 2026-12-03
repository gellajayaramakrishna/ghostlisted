# Requirements: Ghostlisted MCP server

Goal: let any AI agent or MCP client ask Ghostlisted "is this job posting stale?" before a job seeker spends an evening applying. Same evidence-first rules as the website (see product steering): never call a job fake, always show evidence.

Terms: the **board** is `public/board.json` (shape `Board` in `board/types.ts`); **stats** is `public/stats.json` (shape `Stats`).

## 1. Server

1.1 The system shall provide an MCP server in `mcp/server.ts` using the official `@modelcontextprotocol/sdk` package over stdio, with server name `ghostlisted`.

1.2 When the server starts, the system shall load the board and stats from the location in the environment variable `GHOSTLISTED_DATA` (an `http(s)` base URL such as the live site, or a local folder path), defaulting to the local `public/` folder.

1.3 If the board or stats cannot be loaded, then the system shall still start and every tool shall return a clear error telling the user to run `npm run build:board` or set `GHOSTLISTED_DATA`.

1.4 The system shall add an npm script `mcp` that runs the server with `tsx`.

1.5 The system shall register the server for this workspace in `.kiro/settings/mcp.json` so Kiro itself can query the board.

## 2. Tools

2.1 **check_job** `{ url?: string, company?: string, title?: string }`. When `url` is given, the system shall find the job whose posting URL matches after normalizing both (lowercase host, no query string, no hash, no trailing slash). When `url` is absent, the system shall match jobs whose company equals `company` (case-insensitive) and whose title contains `title` (case-insensitive), returning at most 5. If neither `url` nor `title` is given, the system shall return an input error.

2.2 **list_haunted** `{ company?: string, state?: "GHOST" | "FADING", limit?: number }`. The system shall return jobs in state GHOST or FADING (or only the given state), optionally for one company, sorted by score descending then title, at most `limit` (default 10, clamped to 1..50).

2.3 **company_report** `{ company: string }`. The system shall return the company's totals (jobs, alive, fading, ghost), the share of stale postings (fading + ghost) as a percentage, its open-job count change if known, and its 5 highest-scoring postings.

2.4 **find_live_jobs** `{ query: string, location?: string, limit?: number }`. The system shall return ALIVE jobs whose title contains every word of `query` (case-insensitive) and whose location contains `location` if given, sorted by newest first date, at most `limit` (default 10, clamped to 1..50).

2.5 For every job it returns, each tool shall include: company, title, location, posting URL, state, score, first date and whether it was published or first seen, every fired signal with its points and evidence, and the plain-English explanation.

2.6 Each tool result shall contain a short human-readable summary line followed by the structured JSON.

2.7 No tool output shall contain the words "fake", "scam" or "lying".

## 3. Code structure

3.1 The query logic shall live in pure functions in `mcp/queries.ts` (no I/O, no clock), separate from `mcp/server.ts`, so it can be tested without a running server.

## 4. Correctness properties (fast-check, 300 runs each)

4.1 list_haunted never returns an ALIVE job.

4.2 list_haunted results are sorted by score descending and never exceed the clamped limit.

4.3 find_live_jobs only returns ALIVE jobs.

4.4 For any job on the board, check_job with that job's URL (with a random query string or trailing slash added) returns that job.

4.5 No query result rendered to text contains "fake", "scam" or "lying".

4.6 company_report totals equal the counts of that company's jobs on the board.
