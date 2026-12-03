import { describe, expect, it } from "vitest";
import { earlierPostings } from "../scoring/signals/repost";
import { makeCtx, makeEntry, makeJob } from "./fixtures";

const JOB_FIRST = "2025-05-20";

function run(others: Record<string, Parameters<typeof makeEntry>[0]>, jobOver: Parameters<typeof makeJob>[0] = {}) {
  const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST, ...jobOver });
  const jobs = Object.fromEntries(Object.entries(others).map(([uid, over]) => [uid, makeEntry(over)]));
  const ctx = makeCtx({ entry: makeEntry({ requisitionKey: "R1" }), history: { jobs } });
  return earlierPostings(job, ctx);
}

describe("earlierPostings", () => {
  it("returns uid, first date and reason for a shared requisition key 14 days earlier", () => {
    expect(run({ a: { requisitionKey: "R1", firstPublished: "2025-05-06" } })).toEqual([
      { uid: "a", date: "2025-05-06", reason: "same requisition key" },
    ]);
  });

  it("leaves out postings less than 14 days earlier, and later ones", () => {
    expect(
      run({
        close: { requisitionKey: "R1", firstPublished: "2025-05-07" },
        later: { requisitionKey: "R1", firstPublished: "2025-06-01" },
      }),
    ).toEqual([]);
  });

  it("matches the same company, title and description hash", () => {
    const result = run(
      { a: { requisitionKey: null, firstPublished: "2025-04-01" } },
      { requisitionKey: null },
    );
    expect(result).toEqual([{ uid: "a", date: "2025-04-01", reason: "same company, title and description" }]);
  });

  it("prefers the requisition-key reason when both match", () => {
    const result = run({ a: { requisitionKey: "R1", firstPublished: "2025-04-01" } });
    expect(result[0]?.reason).toBe("same requisition key");
  });

  it("uses firstSeen when the other posting has no firstPublished", () => {
    expect(run({ a: { requisitionKey: "R1", firstPublished: null, firstSeen: "2025-04-10" } })[0]?.date).toBe("2025-04-10");
  });

  it("sorts by date, then uid", () => {
    const result = run({
      z: { requisitionKey: "R1", firstPublished: "2025-03-01" },
      b: { requisitionKey: "R1", firstPublished: "2025-04-01" },
      a: { requisitionKey: "R1", firstPublished: "2025-04-01" },
    });
    expect(result.map((e) => e.uid)).toEqual(["z", "a", "b"]);
  });

  it("skips the job's own uid", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST });
    const entry = makeEntry({ requisitionKey: "R1", firstPublished: "2025-01-01" });
    const ctx = makeCtx({ entry, history: { jobs: { [job.uid]: entry } } });
    expect(earlierPostings(job, ctx)).toEqual([]);
  });
});
