# Ghostlisted: Product

## What it is
Ghostlisted is a haunted-themed job board that shows which job postings are likely stale ("ghost jobs"). It uses real hiring data, not AI guessing.

## Users
Job seekers anywhere in the world.

## Core idea
- Every day we pull public job postings from company ATS job boards (Greenhouse, Lever, Ashby).
- We keep a daily snapshot of each board.
- We compute a "haunt score" from evidence in those snapshots (for example posting age, how long a posting has been unchanged, reposting, and disappearance and reappearance).
- Live jobs look solid. Stale ones fade into ghosts.

## Hard rules for all wording in the app
These apply to UI copy, explanations, error messages, metadata, and docs.

- Never say a company is lying, or that a job is fake, fraudulent, or a scam. We show "stale signals" and evidence. The user decides.
- Every flag must show its evidence: dates, counts, and links to the source posting.
- A score or flag with no evidence behind it must not be displayed.
- Use neutral, factual phrasing, for example "First seen 94 days ago" and "Reposted 3 times". Do not use accusatory phrasing. The haunted theme is visual and playful, and must not imply intent by the employer.
- Explanations come from templates filled with evidence, never from free-form generated text.

## Privacy
- No user accounts.
- No tracking, analytics, or third-party trackers.
- Saved jobs live only in the browser (localStorage).
