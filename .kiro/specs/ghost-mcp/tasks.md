# Tasks: Ghostlisted MCP server

- [x] 1. Add dependencies `@modelcontextprotocol/sdk` and `zod`, and the npm script `mcp` (`tsx mcp/server.ts`). Run npm install. (1.1, 1.4)
- [x] 2. Create `mcp/queries.ts` with `normalizeUrl`, `checkJob`, `listHaunted`, `companyReport`, `findLiveJobs`, `renderJob` and `renderResult` as pure functions. (2.1 to 2.7, 3.1)
- [x] 3. Unit tests in `tests/mcp.queries.test.ts` for every tool, including URL normalization, limit clamping, unknown company, missing input, and the banned-words rule. (2)
- [x] 4. Property tests in `tests/mcp.property.test.ts` for properties 4.1 to 4.6 with 300 runs each, reusing the board arbitraries. (4)
- [x] 5. Create `mcp/load.ts` that loads board and stats from a folder or an http(s) base URL, and returns an error value instead of throwing. Unit test it with a temp folder. (1.2, 1.3)
- [x] 6. Create `mcp/server.ts` registering the four tools with zod schemas and the stdio transport. (1.1, 2)
- [x] 7. Smoke test: start the server over stdio against a fixture data folder, list tools, call check_job, and assert the result. (1)
- [x] 8. Add `.kiro/settings/mcp.json` registering the server for this workspace, and add a "Use it from your AI agent" section to README.md with a generic MCP client config snippet and two example questions. Do not name any specific AI vendor other than Kiro. (1.5)
- [x] 9. Run npx tsc --noEmit and npm test, fix code (not tests) until both pass, and report the totals.
