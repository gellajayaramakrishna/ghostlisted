import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hashText } from "../collector/hash";
import { toScoringJob, toSnapshotJob } from "../collector/snapshot";
import type { Job } from "../collector/types";
import { EVERGREEN_PHRASES, evergreenSignal } from "../scoring/signals/evergreen";
import { scoreJob } from "../scoring/score";
import { NUM_RUNS } from "./arbitraries";
import { makeCtx, makeEntry } from "./fixtures";

const job = (over: Partial<Job> = {}): Job => ({
  uid: "greenhouse:Acme:1",
  company: "Acme",
  ats: "greenhouse",
  title: "Engineer",
  location: "Remote",
  url: "https://example.com/1",
  descriptionText: "Plain description.",
  requisitionKey: "R1",
  firstPublished: "2025-03-03T00:00:00.000Z",
  updatedAt: "2025-05-20T10:15:30-04:00",
  fetchedAt: "2025-06-01T06:00:00.000Z",
  ...over,
});

describe("toSnapshotJob (requirement 2.1)", () => {
  it("drops descriptionText and adds descriptionHash and evergreenPhrases", () => {
    const slim = toSnapshotJob(job({ descriptionText: "Our <b>talent pool</b> and evergreen role." }));
    expect(slim).not.toHaveProperty("descriptionText");
    expect(slim.descriptionHash).toBe(hashText("Our <b>talent pool</b> and evergreen role."));
    expect(slim.evergreenPhrases).toEqual(["talent pool", "evergreen"]);
  });

  it("keeps every other field unchanged", () => {
    const full = job();
    const { descriptionText: _removed, ...expected } = full;
    expect(toSnapshotJob(full)).toMatchObject(expected);
  });

  it("uses the same hash as the history entry's descriptionHash", () => {
    expect(toSnapshotJob(job()).descriptionHash).toBe(hashText(job().descriptionText));
  });
});

describe("toScoringJob (requirement 2.10)", () => {
  it("keeps the scoring fields and stands in matched phrases for the text", () => {
    const scoring = toScoringJob(toSnapshotJob(job({ descriptionText: "Always looking for people." })));
    expect(scoring).toEqual({
      uid: "greenhouse:Acme:1",
      company: "Acme",
      ats: "greenhouse",
      title: "Engineer",
      url: "https://example.com/1",
      descriptionText: "always looking",
      requisitionKey: "R1",
      firstPublished: "2025-03-03T00:00:00.000Z",
      updatedAt: "2025-05-20T10:15:30-04:00",
    });
  });

  it("gives the full EVERGREEN result from the slim form, for each phrase and place", () => {
    for (const phrase of EVERGREEN_PHRASES) {
      for (const where of ["title", "description", "both", "none"] as const) {
        const full = job({
          title: where === "title" || where === "both" ? `The ${phrase} role` : "Engineer",
          descriptionText: where === "description" || where === "both" ? `We keep a ${phrase}.` : "Plain.",
        });
        const ctx = makeCtx();
        expect(evergreenSignal(toScoringJob(toSnapshotJob(full)), ctx)).toEqual(evergreenSignal(full, ctx));
      }
    }
  });

  it("gives the same total score and explanation from the slim form", () => {
    const full = job({
      title: "Evergreen Engineer",
      descriptionText: "Join our talent community.",
      firstPublished: "2024-01-01T00:00:00.000Z",
    });
    const ctx = makeCtx({ entry: makeEntry({ firstPublished: "2024-01-01" }) });
    expect(scoreJob(toScoringJob(toSnapshotJob(full)), ctx)).toEqual(scoreJob(full, ctx));
  });

  // Requirement 6.8
  it("property: EVERGREEN is identical from the full text and from the slim form", () => {
    const tokens = [
      ...EVERGREEN_PHRASES,
      "pipeline",
      "sales",
      "evergreens",
      "talent",
      "pool",
      "TALENT POOL",
      "general",
      "application",
      "build",
      "<p>",
      "&amp;",
    ];
    const text = fc
      .array(fc.oneof(fc.constantFrom(...tokens), fc.string({ maxLength: 8 })), { maxLength: 12 })
      .chain((parts) => fc.constantFrom(" ", "\n", "  ", ", ").map((sep) => parts.join(sep)));

    fc.assert(
      fc.property(text, text, (title, description) => {
        const full = job({ title, descriptionText: description });
        const ctx = makeCtx();
        expect(evergreenSignal(toScoringJob(toSnapshotJob(full)), ctx)).toEqual(evergreenSignal(full, ctx));
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
