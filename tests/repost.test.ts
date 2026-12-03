import { describe, it, expect } from "vitest";
import { repostSignal } from "../scoring/signals/repost";
import { makeCtx, makeEntry, makeJob } from "./fixtures";

const JOB_FIRST = "2025-05-20";

function run(
  other: Parameters<typeof makeEntry>[0],
  jobOver: Parameters<typeof makeJob>[0] = {},
  entryOver: Parameters<typeof makeEntry>[0] = {},
) {
  const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST, ...jobOver });
  const ctx = makeCtx({
    entry: makeEntry({ requisitionKey: "R1", ...entryOver }),
    history: { jobs: { "greenhouse:acme:0": makeEntry(other) } },
  });
  return repostSignal(job, ctx);
}

describe("REPOST signal", () => {
  it("fires for a shared requisitionKey first dated exactly 14 days earlier", () => {
    const s = run({ requisitionKey: "R1", firstPublished: "2025-05-06" });
    expect(s.fired).toBe(true);
    expect(s.points).toBe(25);
    expect(s.id).toBe("REPOST");
  });

  it("does not fire when the other posting is 13 days earlier", () => {
    const s = run({ requisitionKey: "R1", firstPublished: "2025-05-07" });
    expect(s.fired).toBe(false);
    expect(s.points).toBe(0);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("does not fire when the other posting is later", () => {
    const s = run({ requisitionKey: "R1", firstPublished: "2025-06-30" });
    expect(s.fired).toBe(false);
  });

  it("uses firstSeen as the first date when firstPublished is null", () => {
    const fires = run(
      { requisitionKey: "R1", firstPublished: null, firstSeen: "2025-05-06" },
      { firstPublished: null },
      { firstSeen: JOB_FIRST },
    );
    expect(fires.fired).toBe(true);

    const close = run(
      { requisitionKey: "R1", firstPublished: null, firstSeen: "2025-05-10" },
      { firstPublished: null },
      { firstSeen: JOB_FIRST },
    );
    expect(close.fired).toBe(false);
  });

  it("fires for the same company, title and description hash under a different uid", () => {
    const s = run(
      { requisitionKey: null, firstPublished: "2025-04-01" },
      { requisitionKey: null },
      { requisitionKey: null },
    );
    expect(s.fired).toBe(true);
    expect(s.evidence).toBe("An earlier posting of the same role at Acme first appeared on 1 Apr 2025.");
  });

  it("does not fire when the company, title or hash differs", () => {
    const base = { requisitionKey: null, firstPublished: "2025-04-01" };
    const opts = [{ requisitionKey: null }, { requisitionKey: null }] as const;
    expect(run({ ...base, company: "Other" }, ...opts).fired).toBe(false);
    expect(run({ ...base, titleKey: "designer" }, ...opts).fired).toBe(false);
    expect(run({ ...base, descriptionHash: "other-hash" }, ...opts).fired).toBe(false);
  });

  it("does not match on a null requisitionKey", () => {
    const s = run(
      { requisitionKey: null, firstPublished: "2025-04-01", descriptionHash: "x" },
      { requisitionKey: null },
      { requisitionKey: null },
    );
    expect(s.fired).toBe(false);
  });

  it("ignores the job's own history entry", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST });
    const entry = makeEntry({ requisitionKey: "R1", firstPublished: "2025-01-01" });
    const ctx = makeCtx({ entry, history: { jobs: { [job.uid]: entry } } });
    expect(repostSignal(job, ctx).fired).toBe(false);
  });

  it("says 'An earlier posting of the same role at <company> first appeared on <date>' for one", () => {
    const s = run({ requisitionKey: "R1", firstPublished: "2013-03-08" });
    expect(s.evidence).toBe("An earlier posting of the same role at Acme first appeared on 8 Mar 2013.");
  });

  it("never shows a raw uid in the evidence", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: {
        jobs: {
          "lever:Acme:79c3f906-622b-4261-8fc6-8af0028caa27": makeEntry({ requisitionKey: "R1", firstPublished: "2013-03-08" }),
          "greenhouse:acme:8": makeEntry({ requisitionKey: "R1", firstPublished: "2025-04-01" }),
        },
      },
    });
    const { evidence } = repostSignal(job, ctx);
    expect(evidence).not.toContain("79c3f906");
    expect(evidence).not.toContain("greenhouse:acme");
    expect(evidence).not.toMatch(/\b(lever|greenhouse|ashby):/i);
  });

  it("gives a count and the oldest date when there are several earlier postings", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: JOB_FIRST });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: {
        jobs: {
          "greenhouse:acme:7": makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-01" }),
          "greenhouse:acme:8": makeEntry({ requisitionKey: "R1", firstPublished: "2025-04-01" }),
        },
      },
    });
    const s = repostSignal(job, ctx);
    expect(s.evidence).toBe("2 earlier postings of the same role at Acme, the oldest from 1 Mar 2025.");
  });
});
