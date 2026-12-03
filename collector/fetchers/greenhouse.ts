import { decodeEntities, htmlToText } from "../hash";
import type { Company, Job } from "../types";
import { asId, asText, isRecord, makeUid, toIso, type GetJson } from "./shared";

export function greenhouseListUrl(token: string): string {
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`;
}

export function greenhouseDetailUrl(token: string, jobId: string): string {
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs/${encodeURIComponent(jobId)}`;
}

/** The Greenhouse job id is the last segment of the uid. */
export function greenhouseJobId(uid: string): string {
  return uid.slice(uid.lastIndexOf(":") + 1);
}

/**
 * Fetch every open Greenhouse job for a company, in one request.
 * `content` is HTML escaped inside JSON: unescape once to get HTML, then reduce it to text.
 * `firstPublished` is always null here. The list endpoint does not have it.
 * Use `fetchGreenhouseDetail` for that, only for jobs never seen before.
 * Throws if the response has no `jobs` array.
 */
export async function fetchGreenhouse(
  company: Company,
  getJson: GetJson,
  fetchedAt: string,
): Promise<Job[]> {
  const body = await getJson(greenhouseListUrl(company.token));
  if (!isRecord(body) || !Array.isArray(body.jobs)) {
    throw new Error(`Unexpected Greenhouse response for ${company.name}: expected { jobs: [...] }`);
  }

  const jobs: Job[] = [];
  for (const item of body.jobs) {
    if (!isRecord(item)) continue;
    const id = asId(item.id);
    if (id === null) continue;

    const location = isRecord(item.location) ? asText(item.location.name) : "";
    jobs.push({
      uid: makeUid("greenhouse", company.name, id),
      company: company.name,
      ats: "greenhouse",
      title: asText(item.title),
      location,
      url: asText(item.absolute_url),
      descriptionText: htmlToText(decodeEntities(asText(item.content))),
      requisitionKey: asId(item.internal_job_id),
      firstPublished: null,
      updatedAt: asText(item.updated_at) || null,
      fetchedAt,
    });
  }
  return jobs;
}

/** GET one job to read `first_published`. Returns an ISO date-time, or null if absent. */
export async function fetchGreenhouseDetail(
  company: Company,
  jobId: string,
  getJson: GetJson,
): Promise<string | null> {
  const body = await getJson(greenhouseDetailUrl(company.token, jobId));
  if (!isRecord(body)) {
    throw new Error(`Unexpected Greenhouse detail response for ${company.name} job ${jobId}`);
  }
  return toIso(body.first_published);
}
