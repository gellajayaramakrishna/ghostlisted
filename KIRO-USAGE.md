# How Kiro was used to build Ghostlisted

I built Ghostlisted inside the Kiro IDE, spec first. Here's what that looked like in practice and where each Kiro feature actually earned its place.

## Steering docs (`.kiro/steering/`)

Before any code, I wrote three steering files:

- **product.md**: what Ghostlisted is, who it's for, and the hard rules. The most important one: never call a job fake or say a company is lying, show stale signals with evidence and let the user decide. Every flag must carry its evidence.
- **tech.md**: the stack, the exact public API endpoints and fields for Greenhouse, Lever and Ashby, the rate limit (2 requests per second), and "no LLM in the scoring path".
- **structure.md**: where things live, and the rule that scoring stays pure and separate from fetching so it can be property-tested.

These paid off more than I expected. When Kiro needed a name for the "updated date keeps changing" signal, it renamed my draft name to `UPDATE_CHURN` and added a test that no explanation text contains "fake", "scam" or "lying", because product.md said so.

## Specs (`.kiro/specs/`)

Four specs, each with EARS-style requirements, a design doc and a task list. Kiro ran every task through its spec-task workflow (each task handed to a sub-agent, then marked done in `tasks.md`).

**1. haunt-engine** (collector + scoring, 51 tasks)

The first draft of the requirements had real bugs, and the spec stage is where they got caught, before any code existed:

- "pipeline" was on the evergreen word list, which would have flagged every data engineering job ("data pipeline", "CI/CD pipeline"). Changed to whole phrases like "talent pipeline".
- The repost rule would have flagged a job posted in three cities on the same day as a "repost". Fixed with a 14-day rule: only an earlier posting at least 14 days older counts.
- Fetching the posting date for every new Greenhouse job on day one meant about 15,000 calls (about 2 hours). Added a cap of 1,500 per run with a queue for the rest.

I edited the requirements, had Kiro update design and tasks to match, and then ran the tasks in batches.

**2. haunted-board** (the website, 59 tasks)

The site, build step, drawer timeline, company pages, watchlist and the visual states, written as a second spec once the engine worked on real data.

**3. ghost-mcp** (MCP server, 9 tasks)

Once the board worked, the obvious next user wasn't a person, it was a job-hunting agent. This spec adds an MCP server with four tools (`check_job`, `list_haunted`, `company_report`, `find_live_jobs`). All the query logic is pure functions, so it got the same treatment as scoring: unit tests, a stdio smoke test that starts the real server and calls a tool, and properties like "list_haunted never returns an ALIVE job" and "checking any job by its URL, with junk query strings added, still finds that job". The server is registered for this workspace in `.kiro/settings/mcp.json`, so Kiro's own agent can query the live board.

**4. costume-upgrade** (the haunting, 9 tasks)

Fog layers and a moon glow behind the headline, chips that filter by state, ghost cards with a scalloped sheet hem and a slow float, fading cards that desaturate and drift, a haunt meter on every card, and tombstone markers in the timeline. The requirements made every effect earn its place (it has to show state or point at evidence), kept AA contrast, and made all of it stop under `prefers-reduced-motion`.

## Property-based testing

The scoring rules are exactly the kind of thing that breaks quietly, so every rule has fast-check properties (300 runs each), for example:

- the score is always an integer from 0 to 100
- firing one more signal never lowers the score
- every fired signal has non-empty evidence
- two postings of the same requisition less than 14 days apart never count as a repost, checked from both sides
- the board never contains a job that isn't in history, and never contains full descriptions

One property caught a real design question. "Making a job older never lowers its score" turned out to be false: when a job's first date moves earlier, an "earlier posting" may no longer be 14 days older, so the repost signal correctly stops firing. Kiro didn't weaken the test to make it pass. It flagged the conflict, explained why the code matched the requirement, and rewrote the property as "every signal except REPOST never loses points as the job ages".

The suite ends at 541 tests across 46 files.

## Real data changed the plan

The first real collection run (13,706 postings) showed one day's snapshot was 88 MB, far too big to commit every day. I had Kiro slim the snapshot format. It noticed that dropping the description text would silently break the evergreen signal, so it stored the matched phrases instead. The format went to minified, then gzipped, keeping the newest 30 days. A day's snapshot went from 88 MB to about 1 MB with the same scores.

## Hooks (`.kiro/hooks/quality-gates.json`)

Two command hooks:

- **On save** of anything in `scoring/`, `collector/` or `board/`: run the test suite.
- **When the agent stops**: type-check and run the full suite once.

For the first two specs I asked Kiro to run the type check and tests at the end of every batch. Before the last two specs I moved that into hooks, so it happened by itself after every single task. It paid off quickly: after task 5 of the MCP spec, the stop hook reported 11 type errors left behind by tasks 2 and 3. They were fixed before the spec's final check task, which then passed cleanly on its first run.

## Where Kiro went beyond the brief

A few things Kiro did that I hadn't asked for and kept:

- a failing company now throws instead of returning an empty list, so one API hiccup can't make a company look like it "shrank" to zero openings
- a run where every company fails writes nothing, instead of an empty snapshot
- an automated accessibility check (axe, WCAG 2.1 AA) and narrow-screen checks of the finished site, which found and fixed a few markup and narrow-screen layout issues
