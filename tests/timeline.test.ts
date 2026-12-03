import { describe, expect, it } from "vitest";
import { buildTimeline, firstDateOf } from "../board/timeline";
import { makeCtx, makeEntry, makeJob } from "./fixtures";

describe("firstDateOf", () => {
  it("uses firstPublished, as a UTC day", () => {
    const job = makeJob({ firstPublished: "2025-05-01T23:30:00-05:00" });
    expect(firstDateOf(job, makeCtx())).toEqual({ date: "2025-05-02", source: "published" });
  });

  it("falls back to firstSeen", () => {
    const ctx = makeCtx({ entry: makeEntry({ firstSeen: "2025-04-04" }) });
    expect(firstDateOf(makeJob(), ctx)).toEqual({ date: "2025-04-04", source: "first-seen" });
  });
});

describe("buildTimeline (requirements 3.2, 3.3)", () => {
  it("labels a published first date", () => {
    const events = buildTimeline(makeJob({ firstPublished: "2025-03-03T00:00:00.000Z" }), makeCtx());
    expect(events).toEqual([{ date: "2025-03-03", kind: "first-published", text: "First published on 3 Mar 2025." }]);
  });

  it("labels a first-seen date as such", () => {
    const ctx = makeCtx({ entry: makeEntry({ firstSeen: "2025-04-04" }) });
    const [event] = buildTimeline(makeJob(), ctx);
    expect(event).toEqual({
      date: "2025-04-04",
      kind: "first-seen",
      text: "First seen by Ghostlisted on 4 Apr 2025. No publish date was available.",
    });
  });

  it("uses 'published on' wording and a re-publish note for Ashby", () => {
    const [event] = buildTimeline(makeJob({ ats: "ashby", firstPublished: "2025-03-03T00:00:00.000Z" }), makeCtx());
    expect(event?.text).toBe("Listed as published on 3 Mar 2025. Ashby's date can be a re-publish date.");
  });

  it("adds an event per earlier posting, with a readable label, date and reason", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20T00:00:00.000Z" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: {
        jobs: {
          "greenhouse:Acme:77": makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-01" }),
          "lever:Acme:abc": makeEntry({ requisitionKey: "R1", firstPublished: "2025-04-01" }),
        },
      },
    });
    const events = buildTimeline(job, ctx);
    expect(events.map((e) => [e.date, e.kind])).toEqual([
      ["2025-03-01", "earlier-posting"],
      ["2025-04-01", "earlier-posting"],
      ["2025-05-20", "first-published"],
    ]);
    expect(events[0]?.text).toBe("An earlier Greenhouse posting first appeared on 1 Mar 2025 (same requisition key).");
    expect(events[1]?.text).toBe("An earlier Lever posting first appeared on 1 Apr 2025 (same requisition key).");
  });

  it("never shows an internal id, however long it is", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20T00:00:00.000Z" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: {
        jobs: {
          "lever:Palantir:79c3f906-622b-4261-8fc6-8af0028caa27": makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-01" }),
          "greenhouse:Acme:123456789012": makeEntry({ requisitionKey: "R1", firstPublished: "2025-04-01" }),
          "mystery:thing:99": makeEntry({ requisitionKey: "R1", firstPublished: "2025-02-01" }),
        },
      },
    });
    const texts = buildTimeline(job, ctx).map((e) => e.text);
    expect(texts).toEqual([
      "An earlier posting first appeared on 1 Feb 2025 (same requisition key).",
      "An earlier Lever posting first appeared on 1 Mar 2025 (same requisition key).",
      "An earlier Greenhouse posting first appeared on 1 Apr 2025 (same requisition key).",
      "First published on 20 May 2025.",
    ]);
    for (const text of texts) expect(text).not.toMatch(/79c3f906|123456789012|:\w+:|mystery/);
  });

  it("links an earlier posting that is still open, and only with an http or https url", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20T00:00:00.000Z" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: {
        jobs: {
          open: makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-01" }),
          closed: makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-02" }),
          unsafe: makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-03" }),
          garbage: makeEntry({ requisitionKey: "R1", firstPublished: "2025-03-04" }),
        },
      },
    });
    const urls: Record<string, string> = {
      open: "https://jobs.example.com/open",
      unsafe: "javascript:alert(1)",
      garbage: "not a url",
    };
    const events = buildTimeline(job, ctx, (uid) => urls[uid]);
    expect(events.map((e) => e.url)).toEqual(["https://jobs.example.com/open", undefined, undefined, undefined, undefined]);
    expect(Object.keys(events[1]!)).not.toContain("url");
  });

  it("leaves out a nearby posting that counts as a multi-location copy", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20T00:00:00.000Z" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: { jobs: { other: makeEntry({ requisitionKey: "R1", firstPublished: "2025-05-10" }) } },
    });
    expect(buildTimeline(job, ctx).map((e) => e.kind)).toEqual(["first-published"]);
  });

  it("adds one event for each updated date after the first", () => {
    const ctx = makeCtx({
      entry: makeEntry({ updatedAts: ["2025-05-01T10:00:00Z", "2025-05-10T10:00:00Z", "2025-05-20T10:00:00Z"] }),
    });
    const events = buildTimeline(makeJob({ firstPublished: "2025-04-01T00:00:00.000Z" }), ctx);
    expect(events.filter((e) => e.kind === "updated").map((e) => e.date)).toEqual(["2025-05-10", "2025-05-20"]);
  });

  it("adds no update event for a single recorded updated date, or none", () => {
    for (const updatedAts of [[], ["2025-05-01T10:00:00Z"]]) {
      const events = buildTimeline(makeJob(), makeCtx({ entry: makeEntry({ updatedAts }) }));
      expect(events.some((e) => e.kind === "updated")).toBe(false);
    }
  });

  it("ignores an unparseable updated date", () => {
    const ctx = makeCtx({ entry: makeEntry({ updatedAts: ["2025-05-01T10:00:00Z", "not a date"] }) });
    expect(buildTimeline(makeJob(), ctx).some((e) => e.kind === "updated")).toBe(false);
  });

  it("orders events ascending by date, with the first date first on ties", () => {
    const job = makeJob({ firstPublished: "2025-05-10T00:00:00.000Z" });
    const ctx = makeCtx({ entry: makeEntry({ updatedAts: ["2025-05-01T00:00:00Z", "2025-05-10T00:00:00Z"] }) });
    const events = buildTimeline(job, ctx);
    expect(events.map((e) => e.kind)).toEqual(["first-published", "updated"]);
    const dates = events.map((e) => e.date);
    expect([...dates].sort()).toEqual(dates);
  });

  it("gives every event a date and non-empty text, with no accusatory words", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20T00:00:00.000Z" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1", updatedAts: ["2025-05-01T00:00:00Z", "2025-05-02T00:00:00Z"] }),
      history: { jobs: { o: makeEntry({ requisitionKey: "R1", firstPublished: "2025-01-01" }) } },
    });
    for (const e of buildTimeline(job, ctx)) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.text.length).toBeGreaterThan(0);
      expect(e.text).not.toMatch(/fake|scam|fraud|lying|liar/i);
    }
  });
});
