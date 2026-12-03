import { describe, expect, it } from "vitest";
import { slugify, uniqueSlugs } from "../board/slug";

describe("slugify", () => {
  it.each([
    ["Stripe", "stripe"],
    ["Grafana Labs", "grafana-labs"],
    ["Doordashusa", "doordashusa"],
    ["  Spaces   everywhere  ", "spaces-everywhere"],
    ["AT&T / Co.", "at-t-co"],
    ["Café Münch", "cafe-munch"],
    ["Rock---Paper", "rock-paper"],
    ["3M", "3m"],
  ])("%s becomes %s", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it.each([[""], ["   "], ["!!!"], ["日本語"]])("gives 'company' for %j", (name) => {
    expect(slugify(name)).toBe("company");
  });

  it("is idempotent", () => {
    for (const name of ["Grafana Labs", "Café Münch", "AT&T"]) {
      expect(slugify(slugify(name))).toBe(slugify(name));
    }
  });
});

describe("uniqueSlugs", () => {
  it("returns one slug per entry, in order", () => {
    expect(
      uniqueSlugs([
        { name: "Stripe", ats: "greenhouse" },
        { name: "Grafana Labs", ats: "greenhouse" },
      ]),
    ).toEqual(["stripe", "grafana-labs"]);
  });

  it("adds the ATS name on a collision", () => {
    expect(
      uniqueSlugs([
        { name: "Acme", ats: "greenhouse" },
        { name: "ACME!", ats: "lever" },
      ]),
    ).toEqual(["acme", "acme-lever"]);
  });

  it("adds a number when the ATS name does not resolve the collision", () => {
    expect(
      uniqueSlugs([
        { name: "Acme", ats: "lever" },
        { name: "Acme", ats: "lever" },
        { name: "Acme", ats: "lever" },
      ]),
    ).toEqual(["acme", "acme-lever", "acme-lever-2"]);
  });

  it("keeps the first entry's slug when a later name matches an assigned suffix", () => {
    const slugs = uniqueSlugs([
      { name: "Acme", ats: "greenhouse" },
      { name: "Acme", ats: "lever" },
      { name: "Acme Lever", ats: "ashby" },
    ]);
    expect(slugs[0]).toBe("acme");
    expect(slugs[1]).toBe("acme-lever");
    expect(new Set(slugs).size).toBe(3);
  });

  it("returns an empty list for no companies", () => {
    expect(uniqueSlugs([])).toEqual([]);
  });
});
