# Tasks: Haunted board (website)

One function or file per task. Do them in order. Requirement numbers are in brackets.

## Setup
- [x] 1. Install `next`, `react`, `react-dom`, `tailwindcss` and its PostCSS plugin, `@types/react`, `@types/react-dom`. (7.8)
- [x] 2. Create `next.config.ts`, `postcss.config.mjs`, and update `tsconfig.json` for Next (`jsx`, `next` plugin, `include` for `app`, `board`, `next-env.d.ts`).
- [x] 3. Add `public/board.json` and `public/stats.json` to `.gitignore`, and add `.next` if missing.
- [x] 4. Update `.kiro/steering/structure.md` to list `/board`, `/scripts` and `/public`.

## Scoring helpers (behavior unchanged)
- [x] 5. Extract and export `earlierPostings()` from `scoring/signals/repost.ts`; `repostSignal` calls it. (1.11)
- [x] 6. Test: `earlierPostings` unit tests; all existing REPOST tests still pass.
- [x] 7. Extract and export `companyCountChange()` from `scoring/signals/shrinking.ts`; `shrinkingSignal` calls it. (1.11)
- [x] 8. Test: `companyCountChange` unit tests (14-day baseline, earliest fallback, single day gives null); all existing SHRINKING tests still pass.

## Board build (pure)
- [x] 9. Create `board/types.ts` with `BoardJob`, `TimelineEvent`, `Board`, `Stats`. (1.4, 1.6)
- [x] 10. Create `board/slug.ts` with `slugify()` and `uniqueSlugs()`. (4.1, 8.7)
- [x] 11. Test: slug unit tests (spaces, symbols, accents, collisions, empty name).
- [x] 12. Test: property, slugs are unique and match `^[a-z0-9-]+$`. (8.7)
- [x] 13. Create `board/timeline.ts` with `buildTimeline()`. (3.2, 3.3)
- [x] 14. Test: timeline unit tests (published vs first-seen label, reposts, update dates, ascending order, single update gives no event).
- [x] 15. Create `board/buildBoard.ts` returning `{ board, stats, skipped }` using an explicit field whitelist. (1.3 to 1.7, 1.9)
- [x] 16. Test: `buildBoard` unit tests on a small fixture (fields, fired signals only, skipped job, sorted by uid, stats totals, count change).
- [x] 17. Create `tests/boardArbitraries.ts` (history plus snapshot, with some snapshot uids missing from history, long unique description markers).
- [x] 18. Test: property, every board uid is in history and the snapshot. (8.1)
- [x] 19. Test: property, score is an integer 0 to 100 and state matches the thresholds. (8.2)
- [x] 20. Test: property, no `descriptionText` key, no description text in the serialized board, exact field set per job. (8.3)
- [x] 21. Test: property, state totals equal the job count, per company and overall. (8.4)
- [x] 22. Test: property, building twice gives identical output. (8.5)
- [x] 23. Create `scripts/build-board.ts` (read, build, size guard, temp-file write, clear errors). (1.2, 1.8, 1.10)
- [x] 24. Update `package.json` scripts: `build:board` and `build`. (1.1)

## App logic (pure)
- [x] 25. Create `app/_lib/filters.ts` with `filterJobs()`. (2.2, 2.3)
- [x] 26. Test: filter unit tests (text, company, state, location, combined, case-insensitive).
- [x] 27. Create `app/_lib/sort.ts` with `sortJobs()`. (2.4)
- [x] 28. Test: sort unit tests (both orders, tie-breaks).
- [x] 29. Test: property, filtering returns a subset and sorting returns a permutation. (8.6)
- [x] 30. Create `app/_lib/paginate.ts` with `visibleJobs(jobs, pages, pageSize = 48)`. (2.8)
- [x] 31. Test: paginate unit tests (first page, more pages, past the end).
- [x] 32. Create `app/_lib/watchlist.ts` (`loadWatchlist`, `toggleSaved`, `removeSaved`, injectable storage, validation, in-memory fallback). (6.2, 6.5)
- [x] 33. Test: watchlist unit tests (add, remove, invalid JSON, invalid entries, storage that throws).
- [x] 34. Create `app/_lib/signalLabels.ts` (id to display label) and `app/_lib/copy.ts` (shared strings). (5.1)
- [x] 35. Test: the About table's points equal real `scoreJob` output for each signal and tier. (5.1)
- [x] 36. Create `app/_lib/contrast.ts` (WCAG ratio) and the color tokens module. (7.1, 7.2)
- [x] 37. Test: contrast ratios for every text and background pair are at least 4.5, and borders and focus ring at least 3. (7.2)
- [x] 38. Test: wording scan finds none of "fake", "scam", "fraud", "lying", "liar" in `app/`, `board/`, or generated explanations. (7.6)

## UI
- [x] 39. Create `app/globals.css`: color tokens, fog background, float and drift keyframes, reduced-motion override, focus ring. (2.6, 2.7, 7.1, 7.3)
- [x] 40. Create `app/layout.tsx`: fonts, header navigation, skip link, footer. (7.3)
- [x] 41. Create `app/_components/ScoreBadge.tsx` (score, state label, icon). (2.5, 7.4)
- [x] 42. Create `app/_components/JobCard.tsx` with ALIVE, FADING and GHOST styling and the save button. (2.5, 2.6, 6.1)
- [x] 43. Create `app/_components/Filters.tsx`, with a live region for the result count. (2.2, 2.3)
- [x] 44. Create `app/_components/Headline.tsx` (server component, from stats). (2.1)
- [x] 45. Create `app/_components/HauntingTimeline.tsx`, merging in the company count event. (3.2, 3.3)
- [x] 46. Create `app/_components/JobDrawer.tsx` (dialog, focus trap, Escape, focus restore, scroll lock, original-posting link). (3.1, 3.4 to 3.6)
- [x] 47. Create `app/_components/Tabs.tsx` ("All postings" and "Your watchlist (n)", arrow keys). (6.3, 7.3)
- [x] 48. Create `app/_components/JobList.tsx` (fetch board, loading and error states, filters, sort, show more, empty state, watchlist tab). (2.8 to 2.10, 6.3, 6.4, 6.6)
- [x] 49. Create `app/page.tsx`. (2.1)
- [x] 50. Create `app/company/[slug]/page.tsx` with `generateStaticParams`, state share, count change, top 20 postings. (4.1 to 4.5)
- [x] 51. Create `app/about/page.tsx`. (5.1 to 5.5)

## Wrap-up
- [x] 52. Run `npm run build` on the real collected data. Check `board.json` size, build time, and that every page is statically generated.
  - Result (snapshot 2026-12-01, 13,706 jobs): `board.json` is 8.13 MB raw, about 0.62 MB gzipped, under the 15 MB guard. `build:board` took 71 s (REPOST scans all of history per job; index history inside `buildBoard` if this grows). `next build` generated 71 pages, all static: `/`, `/about`, `/_not-found`, `/icon.svg`, and 67 company pages from `generateStaticParams`. No dynamic or server-rendered routes.
- [x] 53. Manual pass: keyboard only, 320 px width, reduced motion on, screen reader spot check. Record results in this file.
  - Run against `npm run start` in headless Chrome (playwright-core and axe-core installed in /tmp, not added to the project): 54 of 54 checks passed.
  - Keyboard only: the skip link is the first Tab stop and has a visible focus ring. A card's title button opens the drawer with Enter. Focus moves into the dialog, the page behind is inert and scroll-locked, 40 Tab and Shift+Tab presses stay inside, Escape closes it, and focus returns to the same card. Filters, state checkboxes, sort, Show more, Save and the tabs (arrow keys) all work from the keyboard.
  - 320 px: no horizontal scroll on `/`, `/about` and a company page. The drawer fits.
  - Reduced motion: with no preference the ghost cards float (`ghost-float`), FADING cards drift (`fade-drift`), and the fog and candle animate. With `prefers-reduced-motion: reduce`, all of them compute to `animation: none`.
  - Accessibility: axe-core (WCAG 2.1 A and AA plus best practice) found no violations on the home page, About page, a company page, or the open drawer. There is one h1 per page, labeled landmarks, labeled form fields, and a captioned table.
  - Privacy: the only host contacted is the site itself. The watchlist stores only uid, title, company, url and savedAt, survives a reload, and shows an empty state when emptied.
  - Fixed during the pass: the headline's state counts used invalid list markup (axe `definition-list`), there was no favicon (added `app/icon.svg`), the header nav wrapped at 320 px, and long posting ids made timeline lines hard to read (now cut to 8 characters).
  - Not done: a real screen reader (VoiceOver or NVDA), a touch device, Firefox and Safari. A person should still do these.
  - Open, not changed: (1) the REPOST evidence text, which comes from the scoring code, contains the raw uid (for example `lever:Palantir:79c3f906-...`), and "In plain words" repeats the evidence word for word. Showing a readable posting label there would mean changing the evidence wording in `scoring/`. (2) The "Newest" sort cannot be judged yet, because almost every first date is the first collection day. (3) Unchecked state checkboxes use the browser's grey native box.

## Change: wording and visual polish (2.1, 2.6, 3.2, 8.8, 9.1 to 9.3)
- [x] 54. Add `scoring/format.ts` (`formatDay`, `describeAge`, `formatInteger`) with unit and property tests.
- [x] 55. Reword AGE, REPOST, SHRINKING and UPDATE_CHURN evidence (no ids, dates as `D Mon YYYY`, ages in words). Points and thresholds are unchanged. Update the evidence tests.
- [x] 56. Timeline: no ids in text, a `url` on an earlier posting that is still open, shown as "View that posting". Tests for both.
- [x] 57. Headline counts FADING and GHOST as "look stale", with a note that ALIVE postings may carry a minor signal. Cards and the drawer show the age in words.
- [x] 58. Restyle the three states (ALIVE crisp, FADING dimmer, GHOST pale with a blurred edge). Add `ink-dim`, adjust alphas, extend the contrast tests.
- [x] 59. Property test: no raw uid in evidence, explanation or timeline text.
