import { describe, expect, it } from "vitest";
import { NO_FILTERS, filterJobs, hasFilters, type Filters } from "../app/_lib/filters";
import { makeBoardJob } from "./fixtures";

const jobs = [
  makeBoardJob({ uid: "1", company: "Stripe", companySlug: "stripe", title: "Backend Engineer", location: "Dublin, Ireland", state: "ALIVE" }),
  makeBoardJob({ uid: "2", company: "Stripe", companySlug: "stripe", title: "Product Designer", location: "Remote - US", state: "FADING", score: 40 }),
  makeBoardJob({ uid: "3", company: "Grafana Labs", companySlug: "grafana-labs", title: "Senior Engineer", location: "Remote - EU", state: "GHOST", score: 85 }),
  makeBoardJob({ uid: "4", company: "Acme", companySlug: "acme", title: "Talent Community", location: "", state: "FADING", score: 35 }),
];

const ids = (list: { uid: string }[]) => list.map((j) => j.uid);
const run = (over: Partial<Filters>) => ids(filterJobs(jobs, { ...NO_FILTERS, ...over }));

describe("filterJobs (requirements 2.2, 2.3)", () => {
  it("returns everything, in order, with no filters", () => {
    expect(run({})).toEqual(["1", "2", "3", "4"]);
  });

  it("matches text against the title, ignoring case", () => {
    expect(run({ text: "DESIGNER" })).toEqual(["2"]);
  });

  it("matches text against the company", () => {
    expect(run({ text: "grafana" })).toEqual(["3"]);
    expect(run({ text: "stripe" })).toEqual(["1", "2"]);
  });

  it("requires every word, found in the company or title", () => {
    expect(run({ text: "stripe engineer" })).toEqual(["1"]);
    expect(run({ text: "engineer stripe" })).toEqual(["1"]);
    expect(run({ text: "stripe grafana" })).toEqual([]);
  });

  it("ignores extra spaces in the text", () => {
    expect(run({ text: "   stripe    engineer  " })).toEqual(["1"]);
    expect(run({ text: "   " })).toEqual(["1", "2", "3", "4"]);
  });

  it("does not match text against the location", () => {
    expect(run({ text: "dublin" })).toEqual([]);
  });

  it("filters by company slug", () => {
    expect(run({ company: "stripe" })).toEqual(["1", "2"]);
    expect(run({ company: "nobody" })).toEqual([]);
  });

  it("filters by one state or several, and none means all", () => {
    expect(run({ states: ["GHOST"] })).toEqual(["3"]);
    expect(run({ states: ["FADING", "GHOST"] })).toEqual(["2", "3", "4"]);
    expect(run({ states: [] })).toEqual(["1", "2", "3", "4"]);
  });

  it("filters by location text, ignoring case and surrounding spaces", () => {
    expect(run({ location: "remote" })).toEqual(["2", "3"]);
    expect(run({ location: "  IRELAND " })).toEqual(["1"]);
    expect(run({ location: "us" })).toEqual(["2"]);
  });

  it("combines all filters with AND", () => {
    expect(run({ text: "engineer", location: "remote", states: ["GHOST"], company: "grafana-labs" })).toEqual(["3"]);
    expect(run({ text: "engineer", location: "remote", states: ["ALIVE"] })).toEqual([]);
  });

  it("does not change the input list", () => {
    const copy = [...jobs];
    filterJobs(jobs, { ...NO_FILTERS, text: "stripe" });
    expect(jobs).toEqual(copy);
  });
});

describe("hasFilters", () => {
  it("is false for no filters, and for blank text", () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, text: "  ", location: " " })).toBe(false);
  });

  it("is true when any filter is set", () => {
    expect(hasFilters({ ...NO_FILTERS, text: "a" })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, company: "acme" })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, states: ["ALIVE"] })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, location: "x" })).toBe(true);
  });
});
