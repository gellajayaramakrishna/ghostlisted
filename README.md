# Ghostlisted

**Some job postings are already dead. Ghostlisted shows you which ones.**

Live site: https://ghostlisted-theta.vercel.app
Demo video: VIDEO_URL_HERE

Built for Kiroween 2026, **Costume Contest** category.

![Ghostlisted home page](docs/screenshots/home-desktop.png)

---

## The problem

If you've been job hunting lately you know the feeling. You find a role that fits, spend an evening on the application, and then nothing. Often the role was never really open. It was filled months ago, or it's an "evergreen" post that just collects résumés. People call these ghost jobs, and they're common enough that Ontario now makes employers say whether a posting is for a real, existing vacancy.

Existing ghost job checkers mostly read the text of one posting and guess. That's the part I didn't trust. A posting's own words can't tell you it's been sitting there for three years.

## What Ghostlisted does differently

It looks at **real hiring data over time** instead of guessing.

Big companies publish their openings through applicant tracking systems: Greenhouse, Lever and Ashby. All three have free public job board APIs. Ghostlisted pulls every open posting from 72 companies every day, keeps a dated snapshot, and builds a history for each posting. Then it scores each one from evidence:

| Signal | What it checks | Points |
|---|---|---|
| Posting age | Days since first published (or first seen). 31–90 days: 15, 91–180: 30, 181+: 45 | up to 45 |
| Earlier posting of the same role | The same requisition, or the same title and description, was posted at least 14 days earlier under another ID | 25 |
| Evergreen wording | Phrases like "talent pool", "future opportunities", "general application" (whole phrases only, so "data pipeline" doesn't count) | 15 |
| Shrinking company | The company's total openings dropped 30% or more in the last 14 days while this one stayed up | 10 |
| Updated, never changed | The "updated" date changed 3+ times while the title and description stayed exactly the same | 10 |

Score 0–29 is **Alive**, 30–59 is **Fading**, 60+ is a **Ghost**.

Every flag shows its evidence (dates, counts, a link to the earlier posting). There's no AI in the scoring at all, and the site never says a company is lying. It shows stale signals and lets you decide.

The first run covered **13,706 postings from 72 companies**. 174 came out as ghosts and 3,026 as fading. One example: a Palantir role first published in April 2016 is still open, and an earlier posting of the same role dates back to 2013.

## The costume

Live jobs are solid cards with a warm candle-lit edge. Fading ones desaturate, dim and drift. Ghosts turn pale and translucent, float, and trail a scalloped sheet hem along the bottom. Every card has a small haunt meter with marks at 30 and 60, fog rolls behind the headline, and the drawer's timeline dates sit on little tombstones. The states also differ by shape and icon, not just colour, so they work for colour-blind visitors too. The spooky part is the information: you can tell at a glance which postings are worth your evening. Open any card to see its "haunting history", a timeline of when it was first posted, when it was reposted, and how the company's openings changed around it.

It also respects `prefers-reduced-motion` (no floating or drifting), works with a keyboard, and passed an automated WCAG 2.1 AA check.

![A ghost posting's evidence and haunting history](docs/screenshots/ghost-drawer.png)

## How it's built

```
collector/   fetchers for Greenhouse, Lever, Ashby + rate limiter, retries, history, snapshots
scoring/     pure functions: the five signals, the score, the plain-English explanation
board/       turns history + the latest snapshot into the data the site shows
app/         Next.js site (home, job drawer, company pages, about, watchlist)
data/        companies.json, history.json, gzipped daily snapshots (newest 30 kept)
tests/       unit tests and fast-check property tests (541 tests)
mcp/         MCP server: lets any AI agent check a posting before you apply
.kiro/       specs, steering docs and hooks
```

- **Daily refresh:** a GitHub Actions job runs the collector every morning and commits the new snapshot. Vercel redeploys on that commit, so the board stays current.
- **Polite to the APIs:** at most 2 requests per second, retries with backoff, and a company that keeps failing is skipped for the day without touching its history.
- **Scoring is pure:** no I/O, no clock, no randomness. "Today" is an input, which is what makes it property-testable.
- **No accounts, no tracking.** Your watchlist lives in your browser.

## Run it yourself

```bash
npm install
npm run validate   # drops any company board that no longer exists
npm run collect    # pulls today's postings (first run takes ~15 min because of posting-date lookups)
npm run summary    # prints Alive / Fading / Ghost counts
npm test           # 541 tests
npm run build && npm start
```

## Use it from your AI agent

Job hunting is moving to agents that search and apply for you. Those agents will happily apply to a three-year-old ghost posting. So Ghostlisted also speaks MCP: before an agent applies, it can ask whether the posting looks stale and get the evidence back.

Ghostlisted includes an MCP (Model Context Protocol) server that runs over stdio. It lets an AI agent look up the same stale signals and evidence the site shows. It has four tools: `check_job`, `list_haunted`, `company_report` and `find_live_jobs`. Each answer includes dates, counts and a link to the source posting.

Start it with `npm run mcp`. It reads `board.json` and `stats.json` from the folder or http(s) base URL in the `GHOSTLISTED_DATA` environment variable (default: `public/`).

This repo already registers it for Kiro in `.kiro/settings/mcp.json`. For any other MCP client, add an entry like this to its server config:

```json
{
  "mcpServers": {
    "ghostlisted": {
      "command": "npx",
      "args": ["tsx", "mcp/server.ts"],
      "env": { "GHOSTLISTED_DATA": "public" }
    }
  }
}
```

Run the client from the repo root, or use an absolute path in `args`.

Example questions:

- "Check this posting for stale signals: https://boards.greenhouse.io/example/jobs/123"
- "Which postings at Example Co show the most stale signals, and what is the evidence for each?"

## How I used Kiro

See [KIRO-USAGE.md](KIRO-USAGE.md). Short version: four specs (engine, website, MCP server, costume), three steering docs, property-based tests for every scoring rule and every MCP tool, and hooks that test the code automatically every time Kiro finishes a task.

## Limits

- It only sees companies that use Greenhouse, Lever or Ashby. That's most tech companies, but not all.
- A stale signal isn't proof. Some roles are legitimately always open. That's why every flag shows its evidence instead of a verdict.
- Some signals need history. "Shrinking company" and "updated, never changed" get sharper every day the collector runs.

## License

MIT
