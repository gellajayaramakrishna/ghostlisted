import { describe, expect, it } from "vitest";
import { STATES, STATE_META, SCORE_CAP, firstDateLabel, headlineText, staleCount } from "../app/_lib/copy";
import { SIGNAL_INFO, signalLabel } from "../app/_lib/signalLabels";
import { MAX_SCORE, combine, stateForScore } from "../scoring/score";
import { ageSignal } from "../scoring/signals/age";
import { evergreenSignal } from "../scoring/signals/evergreen";
import { repostSignal } from "../scoring/signals/repost";
import { shrinkingSignal } from "../scoring/signals/shrinking";
import { updateChurnSignal } from "../scoring/signals/updateChurn";
import { TODAY, daysBefore, makeCtx, makeEntry, makeJob } from "./fixtures";

const info = (id: string) => SIGNAL_INFO.find((s) => s.id === id)!;

describe("About table matches the scoring code (requirement 5.1)", () => {
  it("lists the five signals the engine runs", () => {
    expect(SIGNAL_INFO.map((s) => s.id)).toEqual(["AGE", "REPOST", "EVERGREEN", "SHRINKING", "UPDATE_CHURN"]);
  });

  it("AGE tiers give the listed points at both ends of each range", () => {
    for (const rule of info("AGE").rules) {
      const [from, to] = rule.days!;
      for (const days of to === null ? [from, from + 400] : [from, to]) {
        const job = makeJob({ firstPublished: daysBefore(TODAY, days) });
        expect(ageSignal(job, makeCtx()).points, `${days} days`).toBe(rule.points);
      }
    }
  });

  it("AGE tiers cover every day with no gaps or overlaps", () => {
    const ranges = info("AGE").rules.map((r) => r.days!);
    expect(ranges[0]![0]).toBe(0);
    for (let i = 1; i < ranges.length; i++) expect(ranges[i]![0]).toBe(ranges[i - 1]![1]! + 1);
    expect(ranges.at(-1)![1]).toBeNull();
  });

  it("REPOST gives the listed points", () => {
    const job = makeJob({ requisitionKey: "R1", firstPublished: "2025-05-20" });
    const ctx = makeCtx({
      entry: makeEntry({ requisitionKey: "R1" }),
      history: { jobs: { other: makeEntry({ requisitionKey: "R1", firstPublished: "2025-04-01" }) } },
    });
    const signal = repostSignal(job, ctx);
    expect(signal.fired).toBe(true);
    expect(signal.points).toBe(info("REPOST").rules[0]!.points);
  });

  it("EVERGREEN gives the listed points", () => {
    const signal = evergreenSignal(makeJob({ descriptionText: "Join our talent pool." }), makeCtx());
    expect(signal.points).toBe(info("EVERGREEN").rules[0]!.points);
  });

  it("SHRINKING gives the listed points at a 30% drop", () => {
    const ctx = makeCtx({ history: { companyCounts: { Acme: { "2025-05-01": 100, [TODAY]: 70 } } } });
    const signal = shrinkingSignal(makeJob(), ctx);
    expect(signal.fired).toBe(true);
    expect(signal.points).toBe(info("SHRINKING").rules[0]!.points);
  });

  it("UPDATE_CHURN gives the listed points at 3 changes", () => {
    const ctx = makeCtx({
      entry: makeEntry({
        updatedAts: ["2025-01-01", "2025-02-01", "2025-03-01", "2025-04-01"],
        contentHashes: ["c"],
      }),
    });
    const signal = updateChurnSignal(makeJob(), ctx);
    expect(signal.fired).toBe(true);
    expect(signal.points).toBe(info("UPDATE_CHURN").rules[0]!.points);
  });

  it("states the same score cap as the engine", () => {
    expect(SCORE_CAP).toBe(MAX_SCORE);
    const huge = [{ id: "X", fired: true, points: 500, evidence: "e" }];
    expect(combine(huge).score).toBe(SCORE_CAP);
  });

  it("state ranges match the engine's thresholds", () => {
    for (const state of STATES) {
      const { min, max } = STATE_META[state];
      expect(stateForScore(min)).toBe(state);
      expect(stateForScore(max)).toBe(state);
    }
    expect(STATE_META.ALIVE.max + 1).toBe(STATE_META.FADING.min);
    expect(STATE_META.FADING.max + 1).toBe(STATE_META.GHOST.min);
    expect(STATE_META.ALIVE.min).toBe(0);
    expect(STATE_META.GHOST.max).toBe(100);
  });
});

describe("labels and shared copy", () => {
  it("has a label for every signal and falls back to the id", () => {
    for (const s of SIGNAL_INFO) expect(signalLabel(s.id)).toBe(s.label);
    expect(signalLabel("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });

  it("counts only FADING and GHOST as looking stale (polish item 3)", () => {
    expect(staleCount({ fading: 3026, ghost: 174 })).toBe(3200);
    expect(staleCount({ fading: 0, ghost: 0 })).toBe(0);
  });

  it("builds the headline with grouped numbers (requirement 2.1)", () => {
    expect(headlineText(3200, 13706)).toBe("3,200 of 13,706 tracked postings look stale");
    expect(headlineText(0, 0)).toBe("0 of 0 tracked postings look stale");
  });

  it("words the first date by source and ATS, with the age in words", () => {
    const today = "2025-01-12";
    expect(firstDateLabel({ firstDate: "2025-01-02", firstDateSource: "first-seen", ats: "lever" }, today)).toBe("First seen 2 Jan 2025, 10 days ago");
    expect(firstDateLabel({ firstDate: "2025-01-02", firstDateSource: "published", ats: "lever" }, today)).toBe("Published 2 Jan 2025, 10 days ago");
    expect(firstDateLabel({ firstDate: "2025-01-02", firstDateSource: "published", ats: "ashby" }, today)).toBe("Listed as published 2 Jan 2025, 10 days ago");
  });

  it("words old and new ages (polish item 2)", () => {
    const job = { firstDateSource: "published", ats: "greenhouse" } as const;
    expect(firstDateLabel({ ...job, firstDate: "2016-04-08" }, "2026-12-01")).toBe("Published 8 Apr 2016, 10 years ago (3,889 days)");
    expect(firstDateLabel({ ...job, firstDate: "2026-06-08" }, "2026-12-01")).toBe("Published 8 Jun 2026, 5 months ago");
    expect(firstDateLabel({ ...job, firstDate: "2026-12-01" }, "2026-12-01")).toBe("Published 1 Dec 2026, today");
  });
});
