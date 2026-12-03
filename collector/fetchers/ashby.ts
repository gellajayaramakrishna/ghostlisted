import { sha256Hex } from "../hash";
import type { Company, Job } from "../types";
import { asText, isRecord, makeUid, toIso, type GetJson } from "./shared";

export function ashbyUrl(token: string): string {
  return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`;
}

/** Ashby documents no stable id, so the id is a hash of the job URL. */
export function ashbyJobId(jobUrl: string): string {
  return sha256Hex(jobUrl).slice(0, 16);
}

/**
 * Fetch every open Ashby posting for a company.
 * `publishedAt` becomes `firstPublished`. It can be a re-publish date, which
 * the AGE signal's evidence says. Ashby has no updated date, so `updatedAt` is null.
 * Postings without a `jobUrl` are skipped because no id can be built.
 * Throws if the response has no `jobs` array.
 */
export async function fetchAshby(
  company: Company,
  getJson: GetJson,
  fetchedAt: string,
): Promise<Job[]> {
  const body = await getJson(ashbyUrl(company.token));
  if (!isRecord(body) || !Array.isArray(body.jobs)) {
    throw new Error(`Unexpected Ashby response for ${company.name}: expected { jobs: [...] }`);
  }

  const jobs: Job[] = [];
  for (const item of body.jobs) {
    if (!isRecord(item)) continue;
    const jobUrl = asText(item.jobUrl);
    if (jobUrl === "") continue;

    jobs.push({
      uid: makeUid("ashby", company.name, ashbyJobId(jobUrl)),
      company: company.name,
      ats: "ashby",
      title: asText(item.title),
      location: asText(item.location),
      url: jobUrl,
      descriptionText: asText(item.descriptionPlain),
      requisitionKey: null,
      firstPublished: toIso(item.publishedAt),
      updatedAt: null,
      fetchedAt,
    });
  }
  return jobs;
}
