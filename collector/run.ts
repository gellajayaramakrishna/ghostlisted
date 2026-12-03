import { pathToFileURL } from "node:url";
import { fetchAshby } from "./fetchers/ashby";
import { fetchGreenhouse, fetchGreenhouseDetail, greenhouseJobId } from "./fetchers/greenhouse";
import { fetchLever } from "./fetchers/lever";
import type { GetJson } from "./fetchers/shared";
import { carryForwardFirstPublished, updateHistory, type CompanyResult } from "./history";
import { getJson as httpGetJson } from "./http";
import { DETAIL_CAP, planDetailFetches } from "./pending";
import {
  DATA_DIR,
  readCompanies,
  readHistory,
  pruneSnapshots,
  readPending,
  SNAPSHOT_RETENTION,
  writeHistory,
  writePending,
  writeSnapshot,
} from "./snapshot";
import type { Company, Job, PendingDetail } from "./types";

export type RunOptions = {
  dataDir?: string;
  /** YYYY-MM-DD. */
  today: string;
  /** ISO date-time stamped on each job. */
  fetchedAt: string;
  getJson: GetJson;
  cap?: number;
  /** Newest snapshots to keep. Default 30. */
  keepSnapshots?: number;
  log?: (message: string) => void;
};

export type RunSummary = {
  date: string;
  companiesFetched: number;
  companiesSkipped: string[];
  jobCount: number;
  detailsFetched: number;
  detailsFailed: number;
  queueLength: number;
  snapshotsDeleted: number;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function fetchCompany(company: Company, getJson: GetJson, fetchedAt: string): Promise<Job[]> {
  switch (company.ats) {
    case "greenhouse":
      return fetchGreenhouse(company, getJson, fetchedAt);
    case "lever":
      return fetchLever(company, getJson, fetchedAt);
    case "ashby":
      return fetchAshby(company, getJson, fetchedAt);
  }
}

/**
 * One collection run: fetch every company, fetch Greenhouse first_published for
 * new jobs (capped, queued), then write the queue, snapshot and history.
 * A company that still fails after the retries in `getJson` is skipped (1.10).
 * Throws, writing nothing, if no company could be fetched.
 */
export async function runCollection(options: RunOptions): Promise<RunSummary> {
  const {
    today,
    fetchedAt,
    getJson,
    dataDir = DATA_DIR,
    cap = DETAIL_CAP,
    keepSnapshots = SNAPSHOT_RETENTION,
  } = options;
  const log = options.log ?? (() => {});

  const companies = await readCompanies(dataDir);
  const history = await readHistory(dataDir);
  const queue = await readPending(dataDir);

  // 1. Fetch every company's open jobs.
  const results: CompanyResult[] = [];
  const skipped: Company[] = [];
  for (const company of companies) {
    try {
      const jobs = await fetchCompany(company, getJson, fetchedAt);
      results.push({ company: company.name, jobs });
      log(`${company.name}: ${jobs.length} open jobs`);
    } catch (error) {
      skipped.push(company);
      log(`${company.name}: skipped (${errorMessage(error)})`);
    }
  }
  if (companies.length > 0 && results.length === 0) {
    throw new Error("No company could be fetched. Nothing was written.");
  }

  // 2. Plan and run the Greenhouse detail fetches.
  const greenhouse = companies.filter((c) => c.ats === "greenhouse");
  const tokenByCompany = new Map(greenhouse.map((c) => [c.name, c.token]));
  const companyByToken = new Map(greenhouse.map((c) => [c.token, c]));

  const openJobs: PendingDetail[] = results.flatMap(({ company, jobs }) => {
    const token = tokenByCompany.get(company);
    return token === undefined
      ? []
      : jobs.map((job) => ({ uid: job.uid, token, jobId: greenhouseJobId(job.uid) }));
  });

  const plan = planDetailFetches({
    openJobs,
    knownUids: new Set(Object.keys(history.jobs)),
    queue,
    skippedTokens: new Set(skipped.filter((c) => c.ats === "greenhouse").map((c) => c.token)),
    cap,
  });

  const firstPublishedByUid = new Map<string, string>();
  const failedDetails: PendingDetail[] = [];
  for (const item of plan.fetchNow) {
    const company = companyByToken.get(item.token);
    try {
      if (!company) throw new Error(`No company with token ${item.token}`);
      const firstPublished = await fetchGreenhouseDetail(company, item.jobId, getJson);
      if (firstPublished !== null) firstPublishedByUid.set(item.uid, firstPublished);
    } catch (error) {
      failedDetails.push(item);
      log(`detail ${item.uid}: failed, kept in queue (${errorMessage(error)})`);
    }
  }
  const queueNext = [...failedDetails, ...plan.queueNext];

  // 3. Apply fetched dates, then dates remembered from earlier runs.
  const finalResults: CompanyResult[] = results.map(({ company, jobs }) => ({
    company,
    jobs: carryForwardFirstPublished(
      jobs.map((job) => {
        const firstPublished = firstPublishedByUid.get(job.uid);
        return firstPublished === undefined ? job : { ...job, firstPublished };
      }),
      history,
    ),
  }));
  const allJobs = finalResults.flatMap((r) => r.jobs);

  // 4. Write. History goes last: if a run stops early, the next run sees the
  // same jobs as new and the queue already holds them, so none is lost.
  await writePending(queueNext, dataDir);
  await writeSnapshot(today, allJobs, dataDir);
  await writeHistory(updateHistory(history, finalResults, today), dataDir);

  // 5. Delete old snapshots last. A cleanup failure never fails the run.
  let snapshotsDeleted = 0;
  try {
    const deleted = await pruneSnapshots(dataDir, keepSnapshots, today);
    snapshotsDeleted = deleted.length;
    if (deleted.length > 0) log(`Deleted ${deleted.length} old snapshot files: ${deleted.join(", ")}`);
  } catch (error) {
    log(`Snapshot cleanup failed (data is safe): ${errorMessage(error)}`);
  }

  return {
    date: today,
    companiesFetched: results.length,
    companiesSkipped: skipped.map((c) => c.name),
    jobCount: allJobs.length,
    detailsFetched: plan.fetchNow.length - failedDetails.length,
    detailsFailed: failedDetails.length,
    queueLength: queueNext.length,
    snapshotsDeleted,
  };
}

async function main(): Promise<void> {
  const now = new Date();
  const summary = await runCollection({
    today: now.toISOString().slice(0, 10),
    fetchedAt: now.toISOString(),
    getJson: (url) => httpGetJson(url),
    log: (message) => console.log(message),
  });
  console.log(
    `Done ${summary.date}: ${summary.jobCount} jobs from ${summary.companiesFetched} companies, ` +
      `${summary.companiesSkipped.length} skipped, ${summary.detailsFetched} detail fetches, ` +
      `${summary.queueLength} queued for the next run.`,
  );
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(errorMessage(error));
    process.exit(1);
  });
}
