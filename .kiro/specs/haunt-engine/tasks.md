# Tasks: Haunt-score engine and data collector

One function or file per task. Do them in order.

- [x] 1. Set up the project tooling: `package.json`, `tsconfig.json`, `vitest.config.ts`, dev dependencies `vitest`, `fast-check`, `tsx`, `typescript`. (Req 6)
- [x] 2. Create `collector/types.ts` with `Job`, `Company`, `HistoryEntry` (including `firstPublished`), `History`, `PendingDetail`. (1.3, 2.2, 2.3, 1.12)
- [x] 3. Create `scoring/types.ts` with `Signal`, `ScoringContext`, `ScoreResult`, state type. (5.3)

## Hashing
- [x] 4. Create `collector/hash.ts` with `normalizeText()` and `hashText()`. (2.7)
- [x] 5. Test: property test that hashing the same description twice gives the same hash. (6.6)

## Scoring
- [x] 6. Create `scoring/signals/age.ts`, including the "published on <date>" evidence for Ashby. (4.1)
- [x] 7. Test: AGE boundary unit tests (0, 30, 31, 90, 91, 180, 181 days, `firstSeen` fallback, Ashby evidence wording, non-Ashby wording unchanged).
- [x] 8. Create `scoring/signals/repost.ts` with the 14-day earlier-first-date rule. (4.2)
- [x] 9. Test: REPOST unit tests (shared `requisitionKey` 14 days earlier fires, 13 days earlier does not, other uid later does not, same title and hash under a new uid, `firstSeen` fallback, no match, evidence lists earlier uids and dates).
- [x] 10. Create `scoring/signals/evergreen.ts` with the updated phrase list and whole-phrase matching. (4.3)
- [x] 11. Test: EVERGREEN unit tests (each of the 8 phrases, case-insensitive, "pipeline" alone does not match, "sales pipeline" does not match, "evergreens" does not match, no match).
- [x] 12. Create `scoring/signals/shrinking.ts`. (4.4)
- [x] 13. Test: SHRINKING unit tests (29% vs 30%, 14-day baseline, earliest-snapshot fallback, single day).
- [x] 14. Create `scoring/signals/updateChurn.ts`. (4.5)
- [x] 15. Test: UPDATE_CHURN unit tests (2 vs 3 changes, content changed, no `updatedAt`).
- [x] 16. Create `scoring/score.ts` with `combine(signals)` and `scoreJob(job, ctx)`. (5.1, 5.2, 5.3)
- [x] 17. Create `scoring/explain.ts` with `explain(signals)` template. (5.4)
- [x] 18. Test: unit tests for state thresholds (29/30, 59/60) and the 100 cap, and that explanation contains each fired evidence string and none of "fake", "scam", "lying".
- [x] 19. Create fast-check arbitraries in `tests/arbitraries.ts` for jobs, history entries and signal lists.
- [x] 20. Test: property, score is an integer from 0 to 100. (6.1)
- [x] 21. Test: property, making a job older never lowers its score. (6.2)
- [x] 22. Test: property, adding a fired signal never lowers the score. (6.3)
- [x] 23. Test: property, every fired signal has non-empty evidence. (6.4)
- [x] 24. Test: property, no fired signals gives ALIVE and score 0. (6.5)
- [x] 25. Test: property, two postings with the same `requisitionKey` and first dates less than 14 days apart never fire REPOST, checked for both postings. (6.7)

## Collector
- [x] 26. Create `collector/rateLimiter.ts` (2 requests per second). (1.9)
- [x] 27. Create `collector/http.ts` with `getJson()` (retry, backoff, 3 attempts, through the limiter). (1.10)
- [x] 28. Test: `getJson` unit tests with a stubbed fetch (success, retry then success, 3 failures, 404 not retried).
- [x] 29. Create `collector/fetchers/lever.ts`, mapping `createdAt` (epoch ms) to `firstPublished` when present. (1.2, 1.3, 1.5, 1.6)
- [x] 30. Create `collector/fetchers/ashby.ts` with hash-of-`jobUrl` ids and `firstPublished` from `publishedAt`. (1.4, 1.6)
- [x] 31. Create `collector/fetchers/greenhouse.ts` that returns the job list and a `fetchDetail()` function for `first_published`. (1.2, 1.6, 1.7)
- [x] 32. Test: fetcher unit tests against fixture JSON, one per ATS, including Lever with and without `createdAt` and the Ashby date mapping.
- [x] 33. Create `collector/pending.ts` with `planDetailFetches()`: queued open jobs first, then new jobs, cap 1500, rest queued, closed entries dropped. (1.7, 1.8, 1.12, 1.13, 1.14)
- [x] 34. Test: `planDetailFetches` unit tests (under cap, over cap, queue goes first, queue order kept, closed entry dropped, known uid not in queue is skipped).
- [x] 35. Create `collector/history.ts` with `updateHistory()`, including setting `firstPublished` once known. (2.2 to 2.6, 1.13)
- [x] 36. Test: `updateHistory` unit tests (new uid, returning uid, new `updatedAt`, content change, company count, `firstPublished` filled in later).
- [x] 37. Create `collector/snapshot.ts` (read and write snapshot, history and `data/pending-details.json`). (2.1, 1.12)
- [x] 38. Create `collector/run.ts` (fetch all company lists, plan and run detail fetches, skip failed companies, write outputs). (1.1, 1.10, 1.11, 1.13, 2.4)
- [x] 39. Create `collector/validate.ts` (remove 404 tokens, warn on other errors). (3.1 to 3.4)
- [x] 40. Add `data/companies.json` and `data/pending-details.json`, each an empty array, and npm scripts `collect`, `validate`, `test`.

## Change: slim, minified snapshots (2.1, 2.8 to 2.10, 6.8)
- [x] 41. Export `matchEvergreenPhrases()` from `scoring/signals/evergreen.ts`; `evergreenSignal` uses it. Behavior unchanged.
- [x] 42. Add `SnapshotJob` to `collector/types.ts`.
- [x] 43. In `collector/snapshot.ts`: add `toSnapshotJob()`, `toScoringJob()`, `readSnapshot()`; write snapshots and `history.json` minified.
- [x] 44. Point `scripts/summary.ts` at `readSnapshot()` and `toScoringJob()`.
- [x] 45. Tests: snapshot content and minified output, `toSnapshotJob` and `toScoringJob` unit tests, property test for EVERGREEN equality (6.8).
- [x] 46. Rewrite the existing `data/snapshots/2026-12-01.json` in the new format from the old file, with no re-fetching.

## Change: gzip snapshots and retention (2.1, 2.9, 2.11, 2.12)
- [x] 47. In `collector/snapshot.ts`: write snapshots as gzipped `.json.gz`; `readSnapshot()` decompresses.
- [x] 48. Add `pruneSnapshots()` and call it at the end of `runCollection` (failure is logged, not fatal); add `keepSnapshots` to the run options.
- [x] 49. Point `scripts/summary.ts` at `.json.gz` files.
- [x] 50. Tests: gzip output and read-back, `pruneSnapshots` unit tests, run-level retention test.
- [x] 51. Convert `data/snapshots/2026-12-01.json` to `.json.gz` with no re-fetching, then remove the plain file.
