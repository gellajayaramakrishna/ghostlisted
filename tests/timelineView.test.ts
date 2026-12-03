import { describe, expect, it } from "vitest";
import { countChangeText, withCompanyCount } from "../app/_lib/timelineView";
import type { CountChange, TimelineEvent } from "../board/types";

const change = (fromCount: number, toCount: number): CountChange => ({
  fromDate: "2025-05-01",
  fromCount,
  toDate: "2025-06-01",
  toCount,
});

const events: TimelineEvent[] = [
  { date: "2025-03-01", kind: "first-published", text: "First published on 2025-03-01." },
  { date: "2025-05-20", kind: "updated", text: "Updated date changed to 2025-05-20." },
];

describe("countChangeText", () => {
  it("states both counts and both dates, with the percent change", () => {
    expect(countChangeText("Acme", change(100, 70))).toBe(
      "Open jobs at Acme: 100 on 1 May 2025, 70 on 1 Jun 2025 (30% fewer).",
    );
    expect(countChangeText("Acme", change(100, 150))).toContain("(50% more)");
  });

  it("says no change, and handles a baseline of 0", () => {
    expect(countChangeText("Acme", change(10, 10))).toContain("(no change)");
    expect(countChangeText("Acme", change(0, 7))).toContain("(up from 0)");
  });

  it("rounds the percent down, as the SHRINKING evidence does", () => {
    expect(countChangeText("Acme", change(100, 71))).toContain("(29% fewer)");
    expect(countChangeText("Acme", change(3, 2))).toContain("(33% fewer)");
  });
});

describe("withCompanyCount (requirement 3.2)", () => {
  it("returns the job's events unchanged when there is no count change", () => {
    expect(withCompanyCount(events, "Acme", null)).toEqual(events);
  });

  it("adds the company event at its latest date, in date order", () => {
    const merged = withCompanyCount(events, "Acme", change(100, 70));
    expect(merged.map((e) => e.kind)).toEqual(["first-published", "updated", "company-count"]);
    expect(merged.at(-1)?.date).toBe("2025-06-01");
  });

  it("places the company event between events when the dates fall that way", () => {
    const merged = withCompanyCount(events, "Acme", { ...change(5, 4), toDate: "2025-04-01" });
    expect(merged.map((e) => e.kind)).toEqual(["first-published", "company-count", "updated"]);
  });

  it("puts the company event after job events on the same date", () => {
    const same: TimelineEvent[] = [{ date: "2025-06-01", kind: "updated", text: "u" }];
    expect(withCompanyCount(same, "Acme", change(5, 4)).map((e) => e.kind)).toEqual(["updated", "company-count"]);
  });

  it("does not change the events it was given", () => {
    const copy = [...events];
    withCompanyCount(events, "Acme", change(1, 2));
    expect(events).toEqual(copy);
  });
});
