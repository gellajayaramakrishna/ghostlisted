# Design: Haunt-score engine and data collector

Small and file-per-concern. Scoring is pure. The collector does all I/O.

## Layout

```
collector/
  types.ts            Job, Company, History types (shared)
  hash.ts             normalizeText(), hashText()
  rateLimiter.ts      max 2 req/s queue
  http.ts             getJson(): retry + backoff, 3 attempts
  fetchers/greenhouse.ts, lever.ts, ashby.ts   -> Job[]
  history.ts          updateHistory(history, results, today) -> history  (pure), carryForwardFirstPublished()
  pending.ts          planDetailFetches({ openJobs, knownUids, queue, skippedTokens, cap }) -> { fetchNow, queueNext }  (pure)
  snapshot.ts         read/write snapshot (gzip), history and pending-details files; toSnapshotJob(), toScoringJob(), pruneSnapshots()
  run.ts              entry point: loop companies, write outputs
  validate.ts         entry point: remove 404 tokens
scoring/
  types.ts            Signal, ScoreResult, ScoringContext
  signals/age.ts, repost.ts, evergreen.ts, shrinking.ts, updateChurn.ts
  score.ts            scoreJob(job, ctx) -> ScoreResult
  explain.ts          explanation template
tests/
  *.test.ts, *.property.test.ts
```

`scoring/` imports only `scoring/types.ts`. `hash.ts` stays in `collector/` because it uses `node:crypto`. Hashes are computed at collection time and stored in the job and history. Scoring only compares them.

## Data shapes

```ts
type Job = {
  uid: string; company: string; ats: "greenhouse"|"lever"|"ashby";
  title: string; location: string; url: string; descriptionText: string;
  requisitionKey: string | null;
  firstPublished: string | null; updatedAt: string | null; fetchedAt: string;
};

type HistoryEntry = {
  firstSeen: string; lastSeen: string;       // YYYY-MM-DD
  updatedAts: string[];                      // distinct, in order seen
  descriptionHash: string;                   // latest
  contentHashes: string[];                   // distinct hash(title + description)
  company: string; titleKey: string;         // normalized title
  requisitionKey: string | null;
  firstPublished: string | null;             // YYYY-MM-DD, filled in when known
};

type History = {
  jobs: Record<string, HistoryEntry>;        // by uid
  companyCounts: Record<string, Record<string, number>>;  // company -> date -> open jobs
};
```

```ts
// data/pending-details.json is PendingDetail[], oldest first
type PendingDetail = { uid: string; token: string; jobId: string };
```

The extra `HistoryEntry` fields (`contentHashes`, `company`, `titleKey`, `requisitionKey`, `firstPublished`) are the minimum scoring needs for REPOST and the unchanged-content signal.

## Scoring interface

```ts
type Signal = { id: string; fired: boolean; points: number; evidence: string };

type ScoringContext = {
  today: string;                 // YYYY-MM-DD
  entry: HistoryEntry;           // this job's history
  history: History;              // for REPOST and SHRINKING
  descriptionHash: string;
};

scoreJob(job: Job, ctx: ScoringContext): { uid; score; state; signals: Signal[]; explanation: string }
```

- Every signal is `(job, ctx) => Signal`. Not-fired signals return `points: 0` and an evidence string saying why (non-empty).
- `score = min(100, sum(points of fired signals))`. State thresholds: 30 and 60.
- The property tests also call a lower-level `combine(signals: Signal[])` so "extra signal never lowers the score" is tested directly on arbitrary signal lists.

```ts
// A job as stored in data/snapshots/YYYY-MM-DD.json. No descriptionText.
type SnapshotJob = Omit<Job, "descriptionText"> & {
  descriptionHash: string;       // same hash as HistoryEntry.descriptionHash
  evergreenPhrases: string[];    // EVERGREEN phrases found in the description
};
```

## Decisions

- **Slim, minified snapshots:** the first real run wrote an 88.7 MB snapshot for 13,706 jobs, almost all of it description text in indented JSON. We commit a snapshot every day, so snapshots drop `descriptionText` and keep `descriptionHash`. Snapshots and `history.json` are minified. `companies.json` and `pending-details.json` stay indented. Full descriptions are not stored anywhere in the repo.
- **EVERGREEN without the text:** scoring only reads the description for EVERGREEN. `toSnapshotJob()` runs the same phrase matcher (`matchEvergreenPhrases`, exported from `scoring/signals/evergreen.ts`) at collection time and stores the matches. `toScoringJob()` builds the scoring input with those phrases as the description text. The matcher is whole-phrase, and no phrase can form across the join, so the signal, its evidence, and the score are identical (checked by a property test). The scoring rules are unchanged.
- **Gzip and retention:** snapshots are written as `data/snapshots/YYYY-MM-DD.json.gz` (minified JSON, gzip level 9, `node:zlib`) through a temp file and rename. `readSnapshot()` is the only reader. At the end of a run, `pruneSnapshots()` keeps the newest 30 snapshot dates and deletes the rest. It never deletes the date just written, ignores files that are not snapshots, and its failure is logged without failing the run. Deleting old snapshots does not change scores: SHRINKING reads company counts from `history.json`, not from snapshots.
- **Consumers read snapshots with `readSnapshot()` and score with `toScoringJob()`.** `scripts/summary.ts` does. The website build step must too.

- **Dates:** all dates are `YYYY-MM-DD` strings. Day differences use UTC.
- **Name:** the user's "FAKE FRESHNESS" signal is id `UPDATE_CHURN`, label "Updated repeatedly, content unchanged". The product steering bans calling jobs fake.
- **"Changed 3+ times":** `updatedAts.length - 1 >= 3`, and `contentHashes.length === 1`.
- **REPOST scope:** looks at all uids in history, including closed ones. Only an other uid whose first date is at least 14 days before this job's first date counts. First date is `firstPublished`, else `firstSeen`, compared as UTC days. A difference of 13 days does not fire, 14 does. The evidence lists the earlier uids with their first dates.
- **EVERGREEN matching:** one regex per phrase with word boundaries, case-insensitive. The phrases are "talent pool", "talent community", "future opportunities", "always looking", "talent pipeline", "candidate pipeline", "evergreen", "general application".
- **Date mapping:** Lever `firstPublished` = `createdAt` (epoch ms to ISO) or null. Ashby `firstPublished` = `publishedAt`. Greenhouse `firstPublished` comes from the detail call. `updatedAt` is set only for Greenhouse (`updated_at`).
- **AGE evidence for Ashby:** when `ats` is `ashby` and the age comes from `firstPublished`, the evidence reads "published on <date>". Ashby's date can be a re-publish date.
- **Detail fetch cap:** `run.ts` fetches every company's job list first, then calls `planDetailFetches`. It takes queued entries that are still open first (oldest first), then new Greenhouse uids, up to 1500 fetches total. The rest are written to `data/pending-details.json`, and their jobs keep `firstPublished = null`. Queued entries that are no longer open are dropped. Failed fetches stay queued. When a fetch succeeds, the job and its history entry get `firstPublished`. A 1500-call run takes about 12.5 minutes at 2 requests per second.
- **SHRINKING baseline:** the latest recorded date on or before `today - 14 days`. If none, the earliest recorded date. If that is today, no fire.
- **Missing `firstPublished`:** age falls back to `firstSeen`. This underestimates age for jobs we first saw recently, and the evidence says "first seen by Ghostlisted on ...".
- **Normalization:** strip HTML tags, decode entities, lowercase, collapse whitespace, trim. Hash is SHA-256 hex.
- **Rate limit:** one shared limiter spaces calls 500 ms apart. Retries go through it too. Backoff is 1 s, 2 s, 4 s.
- **Partial runs:** a skipped company leaves history untouched. Its jobs are not "closed", just not updated.

## Testing

- Unit tests per signal boundary (30/31, 90/91, 180/181, 29/30, 59/60 days or points).
- Property tests use fast-check arbitraries for jobs, entries and signal lists, and cover the seven properties in requirement 6.
- Fetchers are tested with fixture JSON and a stubbed fetch. No network in tests.
- Snapshot tests check that files are gzip, that no description text reaches the file, that the hash and phrases do, that snapshots and history are single-line, and that EVERGREEN from the slim form equals EVERGREEN from the full text (unit and property).
