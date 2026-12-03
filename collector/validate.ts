import { pathToFileURL } from "node:url";
import { ashbyUrl } from "./fetchers/ashby";
import { greenhouseListUrl } from "./fetchers/greenhouse";
import { leverUrl } from "./fetchers/lever";
import type { GetJson } from "./fetchers/shared";
import { HttpError, getJson as httpGetJson } from "./http";
import { DATA_DIR, readCompanies, writeCompanies } from "./snapshot";
import type { Company } from "./types";

export type ValidationResult = {
  kept: Company[];
  removed: Company[];
  warnings: { company: Company; message: string }[];
};

export function boardUrl(company: Company): string {
  switch (company.ats) {
    case "greenhouse":
      return greenhouseListUrl(company.token);
    case "lever":
      return leverUrl(company.token);
    case "ashby":
      return ashbyUrl(company.token);
  }
}

/**
 * Request every board. A 404 removes the company (3.2). Any other error keeps
 * it and records a warning (3.3). `getJson` is rate limited and retried (3.4).
 */
export async function validateCompanies(
  companies: Company[],
  getJson: GetJson,
  log: (message: string) => void = () => {},
): Promise<ValidationResult> {
  const result: ValidationResult = { kept: [], removed: [], warnings: [] };

  for (const company of companies) {
    try {
      await getJson(boardUrl(company));
      result.kept.push(company);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        result.removed.push(company);
        log(`Removed ${company.name} (${company.ats}/${company.token}): 404`);
      } else {
        const message = error instanceof Error ? error.message : String(error);
        result.kept.push(company);
        result.warnings.push({ company, message });
        log(`Warning: ${company.name} (${company.ats}/${company.token}) kept: ${message}`);
      }
    }
  }
  return result;
}

async function main(): Promise<void> {
  const companies = await readCompanies(DATA_DIR);
  const result = await validateCompanies(companies, (url) => httpGetJson(url), (m) => console.log(m));
  if (result.removed.length > 0) await writeCompanies(result.kept, DATA_DIR);
  console.log(
    `Checked ${companies.length}: ${result.removed.length} removed, ${result.warnings.length} warnings.`,
  );
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
