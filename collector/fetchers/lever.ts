import type { Company, Job } from "../types";
import { asId, asText, isRecord, makeUid, toIso, type GetJson } from "./shared";

export function leverUrl(token: string): string {
  return `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`;
}

/**
 * Fetch every open Lever posting for a company.
 * `createdAt` (epoch ms) becomes `firstPublished` when present. Lever has no
 * updated date, so `updatedAt` is null.
 * Throws if the response is not an array, so a bad response is never recorded as "0 jobs".
 */
export async function fetchLever(
  company: Company,
  getJson: GetJson,
  fetchedAt: string,
): Promise<Job[]> {
  const body = await getJson(leverUrl(company.token));
  if (!Array.isArray(body)) {
    throw new Error(`Unexpected Lever response for ${company.name}: expected an array`);
  }

  const jobs: Job[] = [];
  for (const item of body) {
    if (!isRecord(item)) continue;
    const id = asId(item.id);
    if (id === null) continue;

    const categories = isRecord(item.categories) ? item.categories : {};
    jobs.push({
      uid: makeUid("lever", company.name, id),
      company: company.name,
      ats: "lever",
      title: asText(item.text),
      location: asText(categories.location),
      url: asText(item.hostedUrl),
      descriptionText: asText(item.descriptionPlain),
      requisitionKey: null,
      firstPublished: toIso(item.createdAt),
      updatedAt: null,
      fetchedAt,
    });
  }
  return jobs;
}
