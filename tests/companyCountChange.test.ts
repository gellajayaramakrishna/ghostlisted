import { describe, expect, it } from "vitest";
import { companyCountChange } from "../scoring/signals/shrinking";

const TODAY = "2025-06-15";

describe("companyCountChange", () => {
  it("compares with the latest day on or before 14 days ago", () => {
    expect(companyCountChange({ "2025-05-20": 100, "2025-06-01": 50, "2025-06-10": 45, [TODAY]: 40 }, TODAY)).toEqual({
      fromDate: "2025-06-01",
      fromCount: 50,
      toDate: TODAY,
      toCount: 40,
    });
  });

  it("uses the day exactly 14 days ago when it exists", () => {
    expect(companyCountChange({ "2025-06-01": 10, [TODAY]: 5 }, TODAY)?.fromDate).toBe("2025-06-01");
  });

  it("falls back to the earliest day when none is 14 days old", () => {
    expect(companyCountChange({ "2025-06-10": 100, "2025-06-12": 90, [TODAY]: 60 }, TODAY)).toEqual({
      fromDate: "2025-06-10",
      fromCount: 100,
      toDate: TODAY,
      toCount: 60,
    });
  });

  it("returns null with a single day of counts", () => {
    expect(companyCountChange({ [TODAY]: 50 }, TODAY)).toBeNull();
  });

  it("returns null when there is no count for today", () => {
    expect(companyCountChange({ "2025-06-01": 100 }, TODAY)).toBeNull();
    expect(companyCountChange({}, TODAY)).toBeNull();
  });

  it("reports a baseline of 0 and growth without judging them", () => {
    expect(companyCountChange({ "2025-06-01": 0, [TODAY]: 7 }, TODAY)).toMatchObject({ fromCount: 0, toCount: 7 });
  });
});
