# Ghostlisted: Tech

## Stack
- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel.
- No database. The website reads JSON files committed in the repo.

## Data collection
- A Node/TypeScript script runs daily from a GitHub Actions cron job.
- It writes snapshots as JSON files into `/data` in the repo and commits them.
- The website reads those JSON files.

## Scoring
- No LLM calls anywhere in the scoring path.
- Explanations are generated from templates using the evidence.
- Scoring code is pure (no I/O, no clock reads, no randomness). Pass the current date in as an argument.

## Tests
- Vitest for unit tests.
- fast-check for property-based tests of the scoring engine.

## Public ATS APIs (no auth)

### Greenhouse
`GET https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true`
- Fields: `id`, `internal_job_id`, `title`, `updated_at`, `requisition_id`, `location.name`, `absolute_url`, `content`.
- `first_published` exists only on `GET https://boards-api.greenhouse.io/v1/boards/{token}/jobs/{id}`. Fetch it only for job ids we have never seen before.

### Lever
`GET https://api.lever.co/v0/postings/{site}?mode=json`
- Fields: `id`, `text`, `categories`, `descriptionPlain`, `hostedUrl`.
- `createdAt` may be absent. Treat it as optional.

### Ashby
`GET https://api.ashbyhq.com/posting-api/job-board/{name}`
- Fields: `title`, `descriptionPlain`, `publishedAt`, `jobUrl`.
- No stable id is documented. Build our own id from a hash of `jobUrl`.

## Politeness rules for API calls
- Maximum 2 requests per second.
- Retry with backoff.
- Skip a company after 3 failures. One failing company must not fail the whole run.
