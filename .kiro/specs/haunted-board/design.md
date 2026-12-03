# Design: Haunted board (website)

Static Next.js site. All heavy work happens at build time. The browser downloads one slim `board.json`, filters it in memory, and renders 48 cards at a time.

## Layout

```
board/                       pure, no I/O (like /scoring); shared by the build script and the app
  types.ts                   BoardJob, Board, Stats, TimelineEvent
  slug.ts                    slugify(), uniqueSlugs()
  timeline.ts                buildTimeline(job, entry, ctx)
  buildBoard.ts              buildBoard({ history, jobs, today }) -> { board, stats, skipped }
scripts/
  build-board.ts             I/O entry: read data/, write public/board.json + stats.json
scoring/                     unchanged rules; two helpers extracted (see below)
app/
  layout.tsx, globals.css
  page.tsx                   home
  about/page.tsx
  company/[slug]/page.tsx
  _lib/                      pure UI logic: filters.ts, sort.ts, paginate.ts, watchlist.ts,
                             signalLabels.ts, contrast.ts, copy.ts
  _components/               ScoreBadge, JobCard, Filters, JobList, Headline, HauntingTimeline,
                             JobDrawer, Tabs
tests/                       unit + property tests
public/board.json, stats.json   generated, git-ignored
```

`structure.md` says `/app` reads only `/data`. The board is derived from `/data` at build time, so `/app` still never calls an ATS. `structure.md` needs `/board`, `/scripts` and `/public` added (a task does this).

## Data shapes

```ts
type BoardJob = {
  uid: string; company: string; companySlug: string; ats: "greenhouse" | "lever" | "ashby";
  title: string; location: string; url: string;
  score: number; state: "ALIVE" | "FADING" | "GHOST";
  signals: { id: string; points: number; evidence: string }[];   // fired only
  firstDate: string;                                             // YYYY-MM-DD
  firstDateSource: "published" | "first-seen";
  explanation: string;                                           // from scoring/explain.ts
  timeline: TimelineEvent[];                                     // ascending by date
};
type TimelineEvent = { date: string; kind: "first-published" | "first-seen" | "earlier-posting" | "updated"; text: string; url?: string };
type Board = { generatedFor: string; jobs: BoardJob[] };         // jobs sorted by uid

type Stats = {
  generatedFor: string;                                          // snapshot date
  totals: { jobs: number; alive: number; fading: number; ghost: number; withSignals: number };
  companies: { name: string; slug: string; ats: string; jobs: number; alive: number; fading: number; ghost: number;
               countChange: { fromDate: string; fromCount: number; toDate: string; toCount: number } | null }[];
};
```

## Build step

1. `buildBoard` is pure. For each snapshot job that has a history entry, it calls `scoreJob(job, { today, entry, history, descriptionHash: entry.descriptionHash })`, the same call `scripts/summary.ts` uses. Snapshot jobs have no description text, so they go through `toScoringJob()` first (haunt-engine requirement 2.10). Jobs without an entry are counted in `skipped` and left out.
2. `firstDate` is `job.firstPublished`, else `entry.firstSeen`, as a UTC day. This matches AGE and REPOST.
3. Timeline events: the first date; one `earlier-posting` per result of `earlierPostings()`; one `updated` per `updatedAts` value after the first (only when there are 2 or more). The company count change is not in each job. It lives once in stats, and the drawer merges it into the timeline at display time.
4. Only fired signals are kept in `signals`. Non-fired evidence is dropped to keep `board.json` small. Descriptions never enter the board, because `buildBoard` copies fields by name from a whitelist and never spreads the job object.
5. `scripts/build-board.ts` reads files with the collector's `readHistory` and `readSnapshot` (snapshots are gzipped), writes to a temp file and renames, so a failed build leaves the old files. Size guard: fail above 15 MB. Rough size: 10,000 jobs at 0.3 to 1 KB is 3 to 10 MB raw, and gzip or brotli on Vercel cuts it by about 5 to 8 times.
6. `package.json`: `"build:board": "tsx scripts/build-board.ts"`, `"build": "npm run build:board && next build"`. Run `build:board` once before `next dev`.
7. Vercel redeploys when the daily data commit lands, so the board refreshes daily with no server.
8. Risk: REPOST scans all of history for every job, so build time grows with history size (about 10,000 by N comparisons). The build script logs elapsed time. If it becomes slow, index history by requisition key and content hash inside `buildBoard`. Not needed now.

## Scoring helpers (no rule change)

- `earlierPostings(job, ctx)` is extracted from `repostSignal` and exported. It returns the earlier uids with dates and reason. `repostSignal` calls it, so its output and the existing tests stay the same.
- `companyCountChange(company, today, counts)` is extracted from `shrinkingSignal` with the same baseline rule: latest day on or before today minus 14, else the earliest day, else null. Stats and the signal share it, so they cannot drift apart.

## App

- **Data loading.** The home page is a server component that renders the headline from `stats.json` (imported at build). A client component fetches `/board.json` once and keeps it in state. Filter, sort and paging run in memory with pure functions from `app/_lib`.
- **Paging.** "Show more" adds 48 cards. No virtualization library, so keyboard and screen reader behavior stays simple.
- **Card states.** The ALIVE card has a solid surface. FADING and GHOST apply translucency to a background layer only, and text sits on a separate opaque layer, so contrast holds. GHOST gets a blurred glow from a pseudo-element for the soft edge. Text is never blurred. Float and drift are CSS keyframes, wrapped so that `@media (prefers-reduced-motion: reduce)` removes them. State is also shown by text label and an icon shape.
- **Drawer.** `role="dialog"` with `aria-modal`, focus trap, Escape to close, focus restored to the opener, body scroll lock. It renders the explanation string as given, the evidence list from `signals`, and the timeline plus the company count event from stats.
- **Company page.** `generateStaticParams` from stats, `dynamicParams = false`. It reads `public/board.json` with `fs` at build time and renders the top 20 by the "Most haunted" sort. The share of states is drawn as a bar with the counts and percentages printed beside it.
- **Watchlist.** Key `ghostlisted:watchlist:v1` holds an array of `{ uid, title, company, url, savedAt }`. `watchlist.ts` takes a storage object, so tests pass a fake. Reads and writes are wrapped in try/catch with an in-memory fallback. Entries are validated on read.
- **Tabs.** "All postings" and "Your watchlist (n)" use `role="tablist"` with arrow-key navigation.
- **Slugs.** Lowercase, non-alphanumerics become `-`, trimmed. Collisions get the ATS name, then a number.
- **Theme.** Color tokens in `globals.css` (deep blue-black background, fog gradients, warm candle amber accent, pale ghost blue). Fonts via `next/font` (self-hosted at build, no runtime third-party request). A unit test computes contrast ratios for each text and background token pair.
- **Wording.** User-facing strings live in the components and `copy.ts`. A test scans `app/`, `board/` and the generated explanations for banned words. About-page copy is written without those words ("does not accuse a company of dishonesty").
- **Dates.** Stored as `YYYY-MM-DD` (UTC days). Shown as `D Mon YYYY` with fixed English month names from `scoring/format.ts`, not `Intl`, so the server and the browser always agree. Ages use `describeAge()`: days up to 60, months up to a year, then years with the day count.
- **Evidence without ids.** REPOST evidence gives a count, the company and the oldest date. Timeline events say "An earlier Lever posting first appeared on ...". If the earlier posting is still in the snapshot, the event carries its `url` and the drawer links to it.
- **Card states.** ALIVE: opaque surface, crisp edge and a hard shadow. FADING: a more see-through surface (alpha 0.55), a dashed edge, no shadow, `ink-dim` titles. GHOST: a pale tint (alpha 0.12), a soft multi-layer glow, a transparent border with a separate ring that is blurred 1.4 px, `ghost` colored titles. All of this sits on the card background and pseudo-elements. Text is never blurred, and contrast is tested for the worst case.

## Testing

- Unit: slug, timeline, `buildBoard` on a small fixture, filters, sort, paginate, watchlist, contrast, the About table against real scoring output, the wording scan, and the two extracted helpers.
- Property tests (fast-check, `NUM_RUNS` 300 from `tests/arbitraries.ts`): requirement 8. Generators build a history plus a snapshot that may contain uids missing from history, and descriptions with a long unique marker so any leak is detectable.
- Manual: keyboard walkthrough, 320 px width, reduced-motion on, screen reader spot check, then `npm run build` on the real collected data.
