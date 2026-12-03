/** The name to show for a company: `displayName`, or `name` when it is missing or blank. Pure. */
export function companyDisplayName(entry: { name: string; displayName?: string | undefined }): string {
  const shown = entry.displayName?.trim();
  return shown ? shown : entry.name;
}

/** Map of stable company name -> shown name. */
export function displayNameMap(
  companies: readonly { name: string; displayName?: string | undefined }[],
): Map<string, string> {
  return new Map(companies.map((c) => [c.name, companyDisplayName(c)]));
}
