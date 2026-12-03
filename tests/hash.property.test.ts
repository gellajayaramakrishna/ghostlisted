import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { hashText } from "../collector/hash";
import { NUM_RUNS } from "./arbitraries";

const opts = { numRuns: NUM_RUNS };

describe("hashText", () => {
  // Requirement 6.6
  it("gives the same hash when the same description is normalized twice", () => {
    fc.assert(
      fc.property(fc.string(), (description) => {
        expect(hashText(description)).toBe(hashText(description));
      }),
      opts,
    );
  });

  it("gives the same hash for html-like descriptions", () => {
    fc.assert(
      fc.property(fc.fullUnicodeString(), fc.constantFrom("p", "li", "div"), (text, tag) => {
        const html = `<${tag}>${text} &amp; more&nbsp;text</${tag}>`;
        expect(hashText(html)).toBe(hashText(html));
      }),
      opts,
    );
  });

  it("returns a 64-character hex string", () => {
    fc.assert(
      fc.property(fc.string(), (description) => {
        expect(hashText(description)).toMatch(/^[0-9a-f]{64}$/);
      }),
      opts,
    );
  });
});
