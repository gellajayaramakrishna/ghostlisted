// Score the latest snapshot and print totals. Read-only: writes nothing.
// Usage: npm run summary [YYYY-MM-DD]
import { DATA_DIR, latestSnapshotDate, readCompanies, readHistory, readSnapshot, toScoringJob } from "../collector/snapshot";
import { scoreJob } from "../scoring/score";
import type { HauntState } from "../scoring/types";


async function main(): Promise<void> {
  const date = process.argv[2] ?? (await latestSnapshotDate(DATA_DIR));
  if (!date) throw new Error("No snapshots found in data/snapshots");
  const jobs = (await readSnapshot(date, DATA_DIR)).jobs;
  const history = await readHistory(DATA_DIR);
  const companies = await readCompanies(DATA_DIR);

  const fetched = companies.filter((c) => history.companyCounts[c.name]?.[date] !== undefined);
  const skipped = companies.filter((c) => history.companyCounts[c.name]?.[date] === undefined);

  const states: Record<HauntState, number> = { ALIVE: 0, FADING: 0, GHOST: 0 };
  const signalFires: Record<string, number> = {};
  let missingHistory = 0;
  let withPublishDate = 0;

  for (const job of jobs) {
    const entry = history.jobs[job.uid];
    if (!entry) {
      missingHistory++;
      continue;
    }
    if (job.firstPublished !== null) withPublishDate++;
    const result = scoreJob(toScoringJob(job), { today: date, entry, history, descriptionHash: entry.descriptionHash });
    states[result.state]++;
    for (const s of result.signals) if (s.fired) signalFires[s.id] = (signalFires[s.id] ?? 0) + 1;
  }

  console.log(`Snapshot ${date}`);
  console.log(`Companies fetched: ${fetched.length}`);
  console.log(`Companies skipped: ${skipped.length}${skipped.length ? ` (${skipped.map((c) => c.name).join(", ")})` : ""}`);
  console.log(`Total jobs: ${jobs.length}`);
  console.log(`ALIVE: ${states.ALIVE}  FADING: ${states.FADING}  GHOST: ${states.GHOST}`);
  console.log(`Jobs with a known publish date: ${withPublishDate}`);
  console.log(`Signals fired: ${JSON.stringify(signalFires)}`);
  if (missingHistory > 0) console.log(`Jobs missing from history (not scored): ${missingHistory}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
