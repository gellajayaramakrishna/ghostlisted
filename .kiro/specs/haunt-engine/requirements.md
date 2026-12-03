# Requirements: Haunt-score engine and data collector

Out of scope: the UI (separate spec), the GitHub Actions workflow file.

Terms: a **job** is one normalized posting. A **uid** identifies a posting across days. **History** is `data/history.json`. **Today** is the date passed into the run.

## 1. Collector

1.1 When the collector runs, the system shall read `data/companies.json` as a list of `{ name, ats, token }` where `ats` is `greenhouse`, `lever` or `ashby`.

1.2 When the collector processes a company, the system shall fetch all open jobs from that company's ATS API.

1.3 When a job is fetched, the system shall normalize it to `{ uid, company, ats, title, location, url, descriptionText, requisitionKey, firstPublished, updatedAt, fetchedAt }`.

1.4 The system shall build `uid` as `ats + company + job id`, using a hash of `jobUrl` as the job id for Ashby.

1.5 The system shall set `requisitionKey` to the Greenhouse `internal_job_id`, and to `null` for Lever and Ashby.

1.6 The system shall map dates as follows. Lever: `firstPublished` from `createdAt` (epoch milliseconds, converted to an ISO date-time) when present. Ashby: `firstPublished` from `publishedAt`. Greenhouse: `firstPublished` from requirement 1.7, and `updatedAt` from `updated_at`. The system shall set any date the ATS does not supply to `null`.

1.7 When a Greenhouse job's uid is not in history, the system shall fetch `GET .../jobs/{id}` once to read `first_published`, up to a maximum of 1500 detail fetches per run (queued jobs from requirement 1.13 count toward the 1500).

1.8 While a Greenhouse job's uid is in history and not in the pending queue, the system shall not fetch its detail endpoint.

1.9 The system shall send at most 2 requests per second across all ATS calls.

1.10 If a request fails, the system shall retry with increasing delay, and after 3 failed attempts for a company the system shall skip that company and continue with the rest.

1.11 When a company is skipped, the system shall not delete its existing history entries and shall not record a job count for it that day.

1.12 If more than 1500 Greenhouse jobs need a detail fetch in one run, then the system shall leave `firstPublished` as `null` for the jobs over the cap and append them to the queue in `data/pending-details.json`.

1.13 When a run fetches Greenhouse details, the system shall fetch queued jobs from `data/pending-details.json` first, in the order they were queued, and before jobs that are new that day. When a queued fetch succeeds, the system shall set `firstPublished` on the job and in its history entry and remove it from the queue. If a queued fetch fails after 3 attempts, then the system shall keep it in the queue.

1.14 When a queued job is no longer open on its company's board, the system shall remove it from the queue without fetching it.

## 2. Snapshots and history

2.1 When a run finishes, the system shall write `data/snapshots/YYYY-MM-DD.json.gz` containing all normalized jobs for Today, in the slim form of requirement 2.8.

2.2 When a run finishes, the system shall update history per uid with: `firstSeen`, `lastSeen`, every distinct `updatedAt` value seen in order, and a hash of the normalized description.

2.3 The system shall also store in each history entry the fields scoring needs: `company`, `requisitionKey`, `firstPublished`, normalized title, and the distinct content hashes seen (title plus description).

2.4 When a run finishes, the system shall store per company per day the total number of open jobs.

2.5 When a uid appears for the first time, the system shall set `firstSeen` and `lastSeen` to Today.

2.6 When a uid appears again, the system shall update `lastSeen` and shall not change `firstSeen`.

2.7 When the same description text is normalized twice, the system shall produce the same hash.

2.8 The system shall not store `descriptionText` in a snapshot. Each snapshot job shall keep every other normalized field, and shall add `descriptionHash` (the same hash that history stores) and `evergreenPhrases` (the EVERGREEN phrases found in the description, in the fixed phrase order). The collector shall keep the full description in memory only, for the run.

2.9 The system shall write snapshot content (before compression) and `data/history.json` minified, as one line of JSON followed by a newline. `data/companies.json` stays indented.

2.10 When a job is scored from a snapshot, the system shall build the scoring input from the stored fields, using `evergreenPhrases` in place of the description text, so that the EVERGREEN signal, its evidence, and the total score equal those computed from the full text.

2.11 The system shall write each snapshot gzip-compressed to `data/snapshots/YYYY-MM-DD.json.gz`, and every reader shall load snapshots through `readSnapshot()`, which decompresses them.

2.12 When a run has written its outputs, the system shall delete every snapshot file dated before the newest 30 snapshot dates, and shall never delete the snapshot it just wrote. If cleanup fails, then the system shall log the failure and the run shall still succeed. Cleanup shall not touch `history.json` or any file that is not a snapshot.

## 3. Token validation script

3.1 When the validation script runs, the system shall request every board in `data/companies.json`.

3.2 If a board returns HTTP 404, then the system shall remove that entry from `data/companies.json` and print its name.

3.3 If a board returns any other error, then the system shall keep the entry and print a warning.

3.4 The validation script shall follow the same rate limit as requirement 1.9.

## 4. Signals

Each signal returns `{ fired: boolean, points: number, evidence: string }`. The evidence string is neutral and factual, with dates, counts or links (see product steering).

4.1 **AGE.** The system shall compute days since `firstPublished`, or since `firstSeen` when `firstPublished` is null, and shall return 0 points for 0 to 30 days, 15 for 31 to 90, 30 for 91 to 180, and 45 for 181 or more. The signal fires when points are above 0. When the age comes from `firstSeen`, the evidence shall say so. When the job's `ats` is `ashby` and the age comes from `firstPublished`, the evidence shall say "published on <date>", because Ashby's date can be a re-publish date.

4.2 **REPOST.** A job's first date is its `firstPublished`, or its `firstSeen` when `firstPublished` is null. When history holds another uid that has the same non-null `requisitionKey`, or the same company, same normalized title and same description hash, and that uid's first date is at least 14 days earlier than this job's first date, the system shall fire with 25 points. If the other uid's first date is less than 14 days earlier, or later, the system shall treat it as a multi-location copy and shall not count it. The evidence shall say, in plain words, how many earlier postings there are, at which company, and the date of the oldest ("An earlier posting of the same role at Acme first appeared on 8 Mar 2013." or "3 earlier postings of the same role at Acme, the oldest from 8 Mar 2013."). It shall never show an internal id.

4.3 **EVERGREEN WORDING.** When the title or description contains any of "talent pool", "talent community", "future opportunities", "always looking", "talent pipeline", "candidate pipeline", "evergreen" or "general application", the system shall fire with 15 points. The system shall match whole phrases only and ignore case, so "pipeline" alone, "sales pipeline" and "evergreens" do not match. The evidence shall quote the matched phrases.

4.4 **SHRINKING COMPANY.** While the job is open, when the company's open-job total dropped by 30% or more compared with 14 days before Today, the system shall fire with 10 points. If no snapshot is that old, the system shall compare with the earliest snapshot. If only one day of counts exists, the system shall not fire. The evidence shall give both counts and both dates.

4.5 **UNCHANGED CONTENT, REPEATED UPDATES.** When `updatedAt` has changed 3 or more times while the title and description hash never changed, the system shall fire with 10 points. The evidence shall give the change count and the dates. The signal's name and wording shall not use "fake" (product steering).

## 5. Haunt score

5.1 The system shall compute `score` as the sum of fired signal points, capped at 100.

5.2 The system shall set `state` to ALIVE for 0 to 29, FADING for 30 to 59, and GHOST for 60 to 100.

5.3 The system shall return per job `{ uid, score, state, signals[], explanation }`.

5.4 The system shall build `explanation` from the fired signals' evidence strings with a fixed template, and shall not call an LLM.

5.5 The scoring code shall perform no I/O, read no clock and use no randomness. Today is an input.

## 6. Correctness properties (fast-check)

6.1 For any input, the score is an integer from 0 to 100.

6.2 For any job, making it older never lowers its score.

6.3 For any set of signals, firing one more signal never lowers the score.

6.4 For any job, every fired signal has a non-empty evidence string.

6.5 For any job with no fired signals, the state is ALIVE and the score is 0.

6.6 For any description, normalizing it twice gives the same hash.

6.7 For any two postings with the same `requisitionKey` whose first dates are less than 14 days apart, REPOST does not fire for either posting.

6.8 For any title and description, the EVERGREEN signal computed from a job's snapshot form equals the signal computed from its full text.

6.9 For any job, no evidence or explanation text contains an internal posting id.

7. Evidence wording

7.1 The system shall write dates in evidence as `D Mon YYYY`, and ages in words: "today" and "N days ago" up to 60 days, "N months ago" over 60 days and up to a year, and "N years ago (N,NNN days)" over a year. Points and thresholds are unchanged.
