# Requirements: Haunted board (website)

Out of scope: changes to scoring rules or the collector, user accounts, analytics, translations (copy is English; dates are written `D Mon YYYY` in English, such as `8 Mar 2013`, and the data stays `YYYY-MM-DD`), server-side search.

Terms: **board** is `public/board.json`. **Stats** is `public/stats.json`. **Latest snapshot** is the newest file in `data/snapshots/`. **Card** is one job in a list. **Stale signals** are the fired signals returned by `scoreJob`. A job "shows stale signals" when its score is above 0, which is the same as having at least one fired signal.

## 1. Build step

1.1 When `npm run build` runs, the system shall run `scripts/build-board.ts` before `next build`.

1.2 When the build script runs, the system shall read `data/history.json`, the latest snapshot, and the company counts in history.

1.3 The system shall score every job in the latest snapshot with the existing `scoreJob`, using the snapshot date as today.

1.4 The system shall write `public/board.json` with, per job, exactly these fields: `uid`, `company`, `companySlug`, `ats`, `title`, `location`, `url`, `score`, `state`, `signals` (fired signals only, each `{ id, points, evidence }`), `firstDate`, `firstDateSource` (`published` or `first-seen`), `explanation`, `timeline`.

1.5 The system shall not write `descriptionText`, or any other part of a posting's description, to the board.

1.6 The system shall write `public/stats.json` with the snapshot date, totals per state, the count of jobs that show stale signals, and per company: name, slug, ats, totals per state, and the open-job count change (baseline date and count, latest date and count, or null).

1.7 The system shall include in the board only jobs that are in both the latest snapshot and history, and shall print how many it skipped.

1.8 If there is no snapshot or no history, then the build script shall exit with a non-zero code and a clear message, and shall leave existing output files unchanged.

1.9 The system shall produce identical output for identical input: jobs sorted by `uid`, and no build-time clock in the output.

1.10 The build script shall print the size of `board.json`, and if it exceeds 15 MB, then the script shall fail with a message.

1.11 The system shall not change any scoring rule. Helpers extracted from the signals shall behave exactly as before.

## 2. Home page

2.1 The system shall show a headline "X of Y tracked postings look stale", where X is the number of FADING and GHOST jobs and Y is all jobs, followed by a small line saying that ALIVE postings can still carry a minor signal, and the snapshot date. The headline is rendered at build time from stats.

2.2 The system shall offer filters for search text (matches title or company, case-insensitive), company, state, and location text (case-insensitive substring).

2.3 When several filters are set, the system shall show only jobs that match all of them, and shall announce the result count in a polite live region.

2.4 The system shall offer two sorts. "Most haunted" orders by score descending, then older `firstDate` first, then `uid`. "Newest" orders by `firstDate` descending, then `uid`. The default is "Most haunted".

2.5 Each card shall show title, company, location, first date, a score badge, and a state label.

2.6 The system shall make the three states distinct at a glance. An ALIVE card is solid and crisp. A FADING card is dimmer and see-through, with a dashed edge and a gentle drift. A GHOST card is pale and translucent, with a soft glow, a slightly blurred edge and a slow float. Text is never blurred or made translucent.

2.7 While the visitor prefers reduced motion, the system shall not run float or drift animations, and the states shall stay distinguishable by label, icon and style.

2.8 The system shall render at most 48 cards at first and add 48 more each time the visitor chooses "Show more". It shall never render all jobs at once.

2.9 When no job matches, the system shall say so and offer a "Clear filters" button.

2.10 While the board is loading, the system shall show a loading state. If loading fails, then the system shall show a neutral error message and a retry button.

## 3. Job detail drawer

3.1 When the visitor activates a card, the system shall open a drawer with the title, company, location, score badge, state label, the "Haunting history" timeline, the evidence list, the explanation, and a "View original posting" link to `url`.

3.2 The system shall build the timeline in date order from: first published, or first seen by Ghostlisted (labelled as such); earlier postings that count as reposts, with dates and no internal ids, each linked when that posting is still open; each recorded update date after the first; and the company's open-job count change.

3.3 Each timeline entry and each evidence item shall show a date, a count, or both.

3.4 When a job has no stale signals, the drawer shall say "No stale signals found" and still show the first date.

3.5 The "View original posting" link shall open in a new tab with `rel="noopener noreferrer"`.

3.6 While the drawer is open, the system shall trap focus inside it, close it on Escape, return focus to the card that opened it, and prevent the page behind it from scrolling.

## 4. Company page

4.1 The system shall generate `/company/[slug]` for every company in stats at build time, and shall return 404 for any other slug.

4.2 The page shall show the company's total open postings and the share of ALIVE, FADING and GHOST as counts and percentages, with a text equivalent for any chart.

4.3 The page shall list the company's 20 most haunted postings, using the same card, sort rule, and drawer as the home page.

4.4 The page shall show the company's open-job count change when stats has one.

4.5 Each card shall link its company name to that company's page.

## 5. About page

5.1 The system shall show a table of signals and points: AGE (0 up to 30 days, 15 for 31 to 90, 30 for 91 to 180, 45 for 181 or more), REPOST 25, EVERGREEN WORDING 15, SHRINKING COMPANY 10, UPDATE CHURN 10. It shall also state the cap of 100 and the state thresholds (ALIVE 0 to 29, FADING 30 to 59, GHOST 60 to 100).

5.2 The system shall state what Ghostlisted never claims: it does not accuse a company of dishonesty or call a posting illegitimate, it shows evidence, and the visitor decides.

5.3 The system shall state known limits: age falls back to first-seen when no publish date exists, Ashby's date can be a re-publish date, and signals that need history (reposts, shrinking, update churn) become available as daily snapshots accumulate.

5.4 The system shall list the data sources (public Greenhouse, Lever and Ashby job boards), say that data refreshes daily, and show the snapshot date from stats.

5.5 The system shall state that there are no accounts and no tracking, and that saved jobs stay in the browser.

## 6. Watchlist

6.1 Every card and the drawer shall have a save button that toggles the job and exposes its state with `aria-pressed`.

6.2 The system shall store the watchlist only in `localStorage`, as `{ uid, title, company, url, savedAt }` per job, and shall send nothing over the network.

6.3 The system shall offer a "Your watchlist" tab showing the saved count, listing saved jobs with their current score and state when they are in the board.

6.4 When a saved job is not in the latest board, the system shall list it as "No longer in the latest data" with its saved link and a remove button.

6.5 If `localStorage` is unavailable or holds invalid data, then the system shall keep working with an in-memory list and ignore the invalid data.

6.6 When the watchlist is empty, the system shall show an empty-state message.

## 7. Design, accessibility and wording

7.1 The system shall use a dark, foggy night look with candle-glow accents, defined as color tokens in one place.

7.2 The system shall give normal text a contrast ratio of at least 4.5:1 and UI borders, icons and focus rings at least 3:1, and shall not apply opacity or blur to text.

7.3 Every interactive element shall be reachable and operable by keyboard with a visible focus indicator, the page shall have a skip link, and the tabs shall support arrow keys.

7.4 The system shall not rely on color alone to convey state.

7.5 The layout shall work from a 320 px wide viewport.

7.6 All user-facing copy shall follow the product wording rules and shall not contain the words "fake", "scam", "fraud", "lying" or "liar".

7.7 A score above 0 shall always have at least one evidence item reachable from its card.

7.8 The site shall be statically generated, with no cookies, no analytics, no third-party requests at runtime, and no API routes.

## 8. Correctness properties (fast-check, at least 200 runs each)

8.1 For any history and snapshot, every uid in the board is in history and in the snapshot.

8.2 For any input, every card's score is an integer from 0 to 100 and its state matches the thresholds (0 to 29 ALIVE, 30 to 59 FADING, 60 to 100 GHOST).

8.3 For any input, the serialized board contains no `descriptionText` key and no job's description text, and each job has exactly the fields in 1.4.

8.4 For any input, ALIVE + FADING + GHOST equals the job count in stats, per company and in total, and equals the board length.

8.5 For any input, building twice gives identical output.

8.6 For any list and filters, the filtered result is a subset of the list. For any list, sorting returns a permutation of it.

8.7 For any list of company names, slugs are unique and contain only `a-z`, `0-9` and `-`.

8.8 For any input, no evidence, explanation or timeline text contains an internal posting id (a uid).

9. Wording polish

9.1 The system shall write dates in evidence and on screen as `D Mon YYYY`, and ages in words: "today" and "N days ago" up to 60 days, "N months ago" over 60 days and up to a year, and "N years ago (N,NNN days)" over a year.

9.2 The REPOST evidence shall read "An earlier posting of the same role at <company> first appeared on <date>." for one earlier posting, and "<N> earlier postings of the same role at <company>, the oldest from <date>." for several.

9.3 Where an earlier posting is still open, the drawer shall link to it with "View that posting", opening in a new tab. Only http and https links are used.
