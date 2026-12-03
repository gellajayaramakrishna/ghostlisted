import { describe, it, expect } from "vitest";
import { DETAIL_CAP, planDetailFetches } from "../collector/pending";
import type { PendingDetail } from "../collector/types";

const p = (id: number, token = "acme"): PendingDetail => ({
  uid: `greenhouse:Acme:${id}`,
  token,
  jobId: String(id),
});
const uids = (list: PendingDetail[]) => list.map((x) => x.jobId);
const known = (...ids: number[]) => new Set(ids.map((id) => p(id).uid));

describe("planDetailFetches", () => {
  it("has a default cap of 1500", () => {
    expect(DETAIL_CAP).toBe(1500);
    const open = Array.from({ length: 1600 }, (_, i) => p(i));
    const plan = planDetailFetches({ openJobs: open, knownUids: new Set(), queue: [] });
    expect(plan.fetchNow).toHaveLength(1500);
    expect(plan.queueNext).toHaveLength(100);
  });

  it("fetches all new jobs and queues nothing when under the cap", () => {
    const plan = planDetailFetches({
      openJobs: [p(1), p(2)],
      knownUids: new Set(),
      queue: [],
      cap: 5,
    });
    expect(uids(plan.fetchNow)).toEqual(["1", "2"]);
    expect(plan.queueNext).toEqual([]);
  });

  it("queues new jobs over the cap, in order", () => {
    const plan = planDetailFetches({
      openJobs: [p(1), p(2), p(3), p(4)],
      knownUids: new Set(),
      queue: [],
      cap: 2,
    });
    expect(uids(plan.fetchNow)).toEqual(["1", "2"]);
    expect(uids(plan.queueNext)).toEqual(["3", "4"]);
  });

  it("fetches queued jobs before new jobs", () => {
    const plan = planDetailFetches({
      openJobs: [p(1), p(2), p(3)],
      knownUids: known(1),
      queue: [p(1)],
      cap: 2,
    });
    expect(uids(plan.fetchNow)).toEqual(["1", "2"]);
    expect(uids(plan.queueNext)).toEqual(["3"]);
  });

  it("keeps queue order, and queued jobs over the cap stay ahead of new ones", () => {
    const plan = planDetailFetches({
      openJobs: [p(5), p(6), p(7), p(8)],
      knownUids: known(5, 6, 7),
      queue: [p(5), p(6), p(7)],
      cap: 2,
    });
    expect(uids(plan.fetchNow)).toEqual(["5", "6"]);
    expect(uids(plan.queueNext)).toEqual(["7", "8"]);
  });

  it("drops queued jobs that are no longer open without fetching them", () => {
    const plan = planDetailFetches({
      openJobs: [p(2)],
      knownUids: known(1, 2),
      queue: [p(1), p(2)],
    });
    expect(uids(plan.fetchNow)).toEqual(["2"]);
    expect(plan.queueNext).toEqual([]);
  });

  it("skips known jobs that are not queued", () => {
    const plan = planDetailFetches({
      openJobs: [p(1), p(2)],
      knownUids: known(1, 2),
      queue: [],
    });
    expect(plan.fetchNow).toEqual([]);
    expect(plan.queueNext).toEqual([]);
  });

  it("keeps queued jobs of a skipped company without fetching or dropping them", () => {
    const plan = planDetailFetches({
      openJobs: [p(2, "other")],
      knownUids: known(1, 2),
      queue: [p(1, "down"), p(2, "other")],
      skippedTokens: new Set(["down"]),
    });
    expect(uids(plan.fetchNow)).toEqual(["2"]);
    expect(uids(plan.queueNext)).toEqual(["1"]);
  });

  it("does not list a job twice when it is both new and queued", () => {
    const plan = planDetailFetches({
      openJobs: [p(1)],
      knownUids: new Set(),
      queue: [p(1), p(1)],
      cap: 5,
    });
    expect(uids(plan.fetchNow)).toEqual(["1"]);
    expect(plan.queueNext).toEqual([]);
  });

  it("queues everything when the cap is 0", () => {
    const plan = planDetailFetches({
      openJobs: [p(1), p(2)],
      knownUids: new Set(),
      queue: [],
      cap: 0,
    });
    expect(plan.fetchNow).toEqual([]);
    expect(uids(plan.queueNext)).toEqual(["1", "2"]);
  });
});
