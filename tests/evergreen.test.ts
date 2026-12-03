import { describe, it, expect } from "vitest";
import { EVERGREEN_PHRASES, evergreenSignal, matchEvergreenPhrases } from "../scoring/signals/evergreen";
import { makeCtx, makeJob } from "./fixtures";

const run = (over: Parameters<typeof makeJob>[0]) => evergreenSignal(makeJob(over), makeCtx());

describe("EVERGREEN signal", () => {
  it("has the 8 expected phrases and not bare 'pipeline'", () => {
    expect([...EVERGREEN_PHRASES]).toEqual([
      "talent pool",
      "talent community",
      "future opportunities",
      "always looking",
      "talent pipeline",
      "candidate pipeline",
      "evergreen",
      "general application",
    ]);
  });

  it.each(EVERGREEN_PHRASES)("fires on '%s' in the description", (phrase) => {
    const s = run({ descriptionText: `Join our ${phrase} today.` });
    expect(s.fired).toBe(true);
    expect(s.points).toBe(15);
    expect(s.evidence).toContain(`"${phrase}"`);
  });

  it("fires on a phrase in the title", () => {
    const s = run({ title: "Evergreen Engineer" });
    expect(s.fired).toBe(true);
    expect(s.evidence).toContain("(title)");
  });

  it("ignores case", () => {
    expect(run({ descriptionText: "TALENT POOL" }).fired).toBe(true);
    expect(run({ descriptionText: "Always Looking for people" }).fired).toBe(true);
  });

  it("matches a phrase split by extra whitespace or a newline", () => {
    expect(run({ descriptionText: "our talent   pool" }).fired).toBe(true);
    expect(run({ descriptionText: "our talent\npool" }).fired).toBe(true);
  });

  it("does not match 'pipeline' alone", () => {
    expect(run({ descriptionText: "Own the data pipeline." }).fired).toBe(false);
  });

  it("does not match 'sales pipeline'", () => {
    expect(run({ descriptionText: "Grow the sales pipeline." }).fired).toBe(false);
  });

  it("does not match inside longer words", () => {
    expect(run({ descriptionText: "Plant evergreens." }).fired).toBe(false);
    expect(run({ descriptionText: "Not a talent pooled resource." }).fired).toBe(false);
  });

  it("returns non-empty evidence and 0 points when nothing matches", () => {
    const s = run({ descriptionText: "Build things." });
    expect(s.fired).toBe(false);
    expect(s.points).toBe(0);
    expect(s.evidence.length).toBeGreaterThan(0);
  });

  it("lists every matched phrase once, with where it was found", () => {
    const s = run({ title: "Talent Community", descriptionText: "talent community and evergreen" });
    expect(s.points).toBe(15);
    expect(s.evidence).toContain('"talent community" (title and description)');
    expect(s.evidence).toContain('"evergreen" (description)');
  });
});

describe("matchEvergreenPhrases", () => {
  it("returns matched phrases in the fixed phrase order, once each", () => {
    expect(matchEvergreenPhrases("Evergreen role. Join our talent pool, talent pool!")).toEqual([
      "talent pool",
      "evergreen",
    ]);
  });

  it("returns nothing for no match, 'pipeline' alone, or empty text", () => {
    expect(matchEvergreenPhrases("Own the sales pipeline.")).toEqual([]);
    expect(matchEvergreenPhrases("")).toEqual([]);
  });
});
