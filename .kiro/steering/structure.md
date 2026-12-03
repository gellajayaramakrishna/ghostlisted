# Ghostlisted: Structure

```
/collector   fetchers per ATS, normalizer, snapshot writer
/scoring     pure functions: signals + haunt score (no I/O)
/board       pure functions: build the website's board data from scored jobs (no I/O)
/data        companies.json (list of boards), snapshots/YYYY-MM-DD.json.gz (newest 30 kept), history.json
/scripts     entry scripts: build-board.ts, summary.ts
/app         Next.js pages
/public      generated board.json and stats.json (git-ignored)
/tests       unit + property tests
```

## Rules
- Keep scoring pure and separate from fetching, so it can be property-tested.
- `/scoring` must not import from `/collector`, `/app`, Node I/O modules (`fs`, `http`), or `fetch`.
- `/board` must not import from `/app` or use Node I/O modules. It has no I/O.
- `/collector` normalizes every ATS into one shared job shape before writing snapshots.
- `/app` reads only `/data` and the files built from it in `/public`. It never calls ATS APIs.
- `/data` is written only by the collector (via the GitHub Actions job).
- Snapshots are read only through `readSnapshot()`.
