import { describe, expect, it } from "vitest";
import { DEFAULT_SORT, sortJobs } from "../app/_lib/sort";
import { makeBoardJob } from "./fixtures";

const job = (uid: string, score: number, firstDate: string) => makeBoardJob({ uid, score, firstDate });
const ids = (list: { uid: string }[]) => list.map((j) => j.uid);

describe("sortJobs (requirement 2.4)", () => {
  it("defaults to most haunted", () => {
    expect(DEFAULT_SORT).toBe("most-haunted");
  });

  it("most haunted: score high to low", () => {
    const list = [job("a", 10, "2025-01-01"), job("b", 85, "2025-01-01"), job("c", 40, "2025-01-01")];
    expect(ids(sortJobs(list, "most-haunted"))).toEqual(["b", "c", "a"]);
  });

  it("most haunted: on equal scores the older first date comes first", () => {
    const list = [job("a", 40, "2025-03-01"), job("b", 40, "2024-01-01"), job("c", 40, "2025-01-01")];
    expect(ids(sortJobs(list, "most-haunted"))).toEqual(["b", "c", "a"]);
  });

  it("most haunted: on equal score and date the uid decides", () => {
    const list = [job("z", 40, "2025-01-01"), job("a", 40, "2025-01-01"), job("m", 40, "2025-01-01")];
    expect(ids(sortJobs(list, "most-haunted"))).toEqual(["a", "m", "z"]);
  });

  it("newest: newer first date first", () => {
    const list = [job("a", 90, "2024-01-01"), job("b", 0, "2025-06-01"), job("c", 50, "2025-01-01")];
    expect(ids(sortJobs(list, "newest"))).toEqual(["b", "c", "a"]);
  });

  it("newest: on equal dates the uid decides, not the score", () => {
    const list = [job("b", 90, "2025-06-01"), job("a", 0, "2025-06-01")];
    expect(ids(sortJobs(list, "newest"))).toEqual(["a", "b"]);
  });

  it("returns a new array and leaves the input alone", () => {
    const list = [job("b", 1, "2025-01-01"), job("a", 2, "2025-01-01")];
    const copy = [...list];
    const sorted = sortJobs(list, "most-haunted");
    expect(sorted).not.toBe(list);
    expect(list).toEqual(copy);
  });

  it("handles an empty list", () => {
    expect(sortJobs([], "newest")).toEqual([]);
  });

  it("sorts uids by code point, not by locale", () => {
    const list = [job("b", 1, "2025-01-01"), job("B", 1, "2025-01-01"), job("a", 1, "2025-01-01")];
    expect(ids(sortJobs(list, "most-haunted"))).toEqual(["B", "a", "b"]);
  });
});
