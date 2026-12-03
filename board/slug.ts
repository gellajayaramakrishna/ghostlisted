/**
 * Turn a company name into a URL-safe slug: lowercase a-z, 0-9 and "-".
 * Accents are removed. Anything else becomes "-". Never empty.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug === "" ? "company" : slug;
}

/**
 * One unique slug per entry, in the same order. The first entry with a given
 * slug keeps it. A later collision gets the ATS name added, then a number.
 * Pass entries in a stable order (for example sorted by name) so slugs never
 * change between builds.
 */
export function uniqueSlugs(entries: readonly { name: string; ats: string }[]): string[] {
  const used = new Set<string>();
  return entries.map(({ name, ats }) => {
    const base = slugify(name);
    let slug = base;
    if (used.has(slug)) slug = `${base}-${slugify(ats)}`;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${slugify(ats)}-${n}`;
    used.add(slug);
    return slug;
  });
}
