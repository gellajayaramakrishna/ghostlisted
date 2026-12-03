import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { slugify, uniqueSlugs } from "../board/slug";
import { NUM_RUNS } from "./arbitraries";

const opts = { numRuns: NUM_RUNS };
const SLUG = /^[a-z0-9-]+$/;

// Names drawn from a small pool so collisions are common, plus free text.
const arbName = fc.oneof(
  fc.constantFrom("Acme", "ACME", "acme!", "Acme Co", "Beta", "Café", "Cafe", "A-B", "a b", "3M", ""),
  fc.string({ maxLength: 12 }),
  fc.fullUnicodeString({ maxLength: 8 }),
);
const arbEntries = fc.array(
  fc.record({ name: arbName, ats: fc.constantFrom("greenhouse", "lever", "ashby") }),
  { maxLength: 30 },
);

describe("slug properties", () => {
  // Requirement 8.7
  it("slugs are unique and contain only a-z, 0-9 and '-'", () => {
    fc.assert(
      fc.property(arbEntries, (entries) => {
        const slugs = uniqueSlugs(entries);
        expect(slugs).toHaveLength(entries.length);
        expect(new Set(slugs).size).toBe(slugs.length);
        for (const slug of slugs) expect(slug).toMatch(SLUG);
      }),
      opts,
    );
  });

  it("slugify always gives a non-empty URL-safe slug with no leading or trailing '-'", () => {
    fc.assert(
      fc.property(arbName, (name) => {
        const slug = slugify(name);
        expect(slug).toMatch(SLUG);
        expect(slug.startsWith("-") || slug.endsWith("-")).toBe(false);
      }),
      opts,
    );
  });

  it("uniqueSlugs is deterministic for the same input", () => {
    fc.assert(
      fc.property(arbEntries, (entries) => {
        expect(uniqueSlugs(entries)).toEqual(uniqueSlugs(entries));
      }),
      opts,
    );
  });
});
