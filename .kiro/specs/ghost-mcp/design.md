# Design: Ghostlisted MCP server

## Files

- `mcp/queries.ts`: pure functions `normalizeUrl`, `checkJob`, `listHaunted`, `companyReport`, `findLiveJobs`, `renderJob`, `renderResult`. Input is a `Board` and `Stats` already loaded in memory.
- `mcp/load.ts`: `loadData(source)` reads `board.json` and `stats.json` from a folder path or fetches them from an `http(s)` base URL. Returns `{ board, stats } | { error }`.
- `mcp/server.ts`: creates `McpServer({ name: "ghostlisted", version })`, registers the four tools with zod input schemas, loads data once at start, connects `StdioServerTransport`.
- `.kiro/settings/mcp.json`: `{ "mcpServers": { "ghostlisted": { "command": "npx", "args": ["tsx", "mcp/server.ts"], "disabled": false } } }`.

## Output format

Each tool returns one text content block:

```
<summary line, e.g. "1 match. Ghost (score 70): Deployment Strategist at Palantir.">

<JSON.stringify(result, null, 2)>
```

Jobs are rendered with `renderJob` so the field set is identical everywhere (requirement 2.5).

## Matching rules

- URL normalize: parse with `URL`, lowercase host, drop search and hash, drop one trailing slash. Unparseable input falls back to trimmed lowercase text.
- Company match: case-insensitive equality on name or slug.
- Title / query match: every whitespace-separated word of the query appears in the lowercased title.

## Error handling

Data load failure is kept as state; every tool then returns `isError: true` with the fix instructions (requirement 1.3). Bad tool input returns `isError: true` with a one-line reason.

## Testing

`tests/mcp.queries.test.ts` (unit) and `tests/mcp.property.test.ts` (properties 4.1 to 4.6, reusing `tests/boardArbitraries.ts`). A smoke test starts the server over stdio with a fixture data folder, lists tools, and calls check_job once.
