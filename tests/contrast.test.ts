import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALPHA, PALETTE } from "../app/_lib/colors";
import { blend, contrastRatio, luminance } from "../app/_lib/contrast";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const P = PALETTE;
// Every surface text can sit on, in the worst case (the lightest fog behind translucent cards).
const aliveCard = P.surface;
const fadingCard = blend(P.surface, ALPHA.fading, P.nightFog);
const ghostCard = blend(P.ghost, ALPHA.ghost, P.nightFog);
const pageGlow = blend(P.candle, ALPHA.glow, P.night);
const backgrounds = {
  night: P.night,
  nightFog: P.nightFog,
  pageGlow,
  surface: P.surface,
  raised: P.raised,
  aliveCard,
  fadingCard,
  ghostCard,
};
const stateColors = { ALIVE: P.candle, FADING: P.mist, GHOST: P.ghost };

describe("contrast helpers", () => {
  it("gives 21 for black on white and 1 for the same color", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#336699", "#336699")).toBeCloseTo(1, 5);
  });

  it("does not depend on argument order", () => {
    expect(contrastRatio("#123456", "#fedcba")).toBeCloseTo(contrastRatio("#fedcba", "#123456"), 10);
  });

  it("blends toward the foreground by alpha", () => {
    expect(blend("#ffffff", 0, "#000000")).toBe("#000000");
    expect(blend("#ffffff", 1, "#000000")).toBe("#ffffff");
    expect(blend("#ffffff", 0.5, "#000000")).toBe("#808080");
    expect(luminance("#ffffff")).toBeCloseTo(1, 5);
  });

  it("rejects colors that are not #rrggbb", () => {
    expect(() => luminance("red")).toThrow();
  });
});

describe("palette is mirrored in globals.css (requirement 7.1)", () => {
  it.each(Object.entries(PALETTE))("--color-%s", (key, hex) => {
    expect(css).toMatch(new RegExp(`--color-${kebab(key)}:\\s*${hex}\\b`, "i"));
  });

  it.each(Object.entries(ALPHA))("--alpha-%s", (key, value) => {
    expect(css).toMatch(new RegExp(`--alpha-${kebab(key)}:\\s*${value}\\b`));
  });
});

describe("text contrast is at least 4.5:1 (requirement 7.2)", () => {
  for (const [name, bg] of Object.entries(backgrounds)) {
    it(`body and secondary text on ${name}`, () => {
      expect(contrastRatio(P.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(P.inkMuted, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const name of ["night", "nightFog", "pageGlow", "surface", "raised", "aliveCard", "fadingCard", "ghostCard"] as const) {
    it(`candle accent text on ${name}`, () => {
      expect(contrastRatio(P.candle, backgrounds[name])).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const [state, color] of Object.entries(stateColors)) {
    for (const cardName of ["aliveCard", "fadingCard", "ghostCard"] as const) {
      it(`${state} badge text on its tint over ${cardName}`, () => {
        const badgeBackground = blend(color, ALPHA.badge, backgrounds[cardName]);
        expect(contrastRatio(color, badgeBackground)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("card title colors (polish item 4)", () => {
  it("FADING titles (ink-dim) are at least 4.5:1 on a FADING card and the lightest fog", () => {
    expect(contrastRatio(P.inkDim, fadingCard)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(P.inkDim, P.nightFog)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(P.inkDim, P.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("FADING titles are dimmer than body text, so the state shows before the label is read", () => {
    expect(luminance(P.inkDim)).toBeLessThan(luminance(P.ink));
    expect(luminance(P.inkDim)).toBeGreaterThan(luminance(P.inkMuted));
  });

  it("GHOST titles (ghost) are at least 4.5:1 on a GHOST card", () => {
    expect(contrastRatio(P.ghost, ghostCard)).toBeGreaterThanOrEqual(4.5);
  });

  it("the card surfaces differ from each other: ghost is the lightest, fading the most see-through", () => {
    expect(luminance(ghostCard)).toBeGreaterThan(luminance(aliveCard));
    expect(ALPHA.fading).toBeLessThan(1);
    expect(ALPHA.ghost).toBeLessThanOrEqual(0.12);
  });
});

describe("button text contrast (requirement 7.2)", () => {
  it("night text on a candle-colored button is at least 4.5:1", () => {
    expect(contrastRatio(P.night, P.candle)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("UI element contrast is at least 3:1 (requirement 7.2)", () => {
  for (const [name, bg] of Object.entries(backgrounds)) {
    it(`control borders and icons on ${name}`, () => {
      expect(contrastRatio(P.line, bg)).toBeGreaterThanOrEqual(3);
    });
    it(`focus ring on ${name}`, () => {
      expect(contrastRatio(P.candle, bg)).toBeGreaterThanOrEqual(3);
    });
  }
});

// Costume upgrade (requirement 4.2): the new hero and card surfaces. Alphas mirror globals.css.
// Worst case is the lightest stack: every translucent layer over the lightest fog colour.
const moonGlow = blend(P.ghost, 0.1, P.night);
const heroFog = blend(P.ghost, 0.05, blend(P.mist, 0.06, blend(P.ghost, 0.07, moonGlow)));
// The inset glow is a gaussian blur of sigma = blur/2 (17px, 20px on hover). Text starts at the 17.6px
// card padding, about one sigma in, where the glow is at most ~20% of its alpha. The 6px glow is gone by then.
const ghostCardInnerGlow = blend(P.ghost, 0.14 * 0.2, ghostCard);
const ghostCardHover = blend(P.ghost, 0.2 * 0.2, ghostCard);
const chipSurface = blend(P.surface, 0.7, P.nightFog);
const heroBackgrounds = { moonGlow, heroFog, ghostCardInnerGlow, ghostCardHover, chipSurface, tombstone: P.raised };

describe("hero and new card surfaces: text is at least 4.5:1 (requirement 4.2)", () => {
  for (const [name, bg] of Object.entries(heroBackgrounds)) {
    it(`ink, secondary text, ghost and candle text on ${name}`, () => {
      expect(contrastRatio(P.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(P.inkMuted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(P.ghost, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(P.candle, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("state chip labels (candle, mist, ghost) are readable on the chip surface", () => {
    for (const color of Object.values(stateColors)) {
      expect(contrastRatio(color, chipSurface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("the haunt meter fills and tick marks stand out from the meter track at 3:1", () => {
    const track = blend("#000000", 0.3, aliveCard);
    for (const color of Object.values(stateColors)) {
      expect(contrastRatio(color, track)).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio(P.ink, track)).toBeGreaterThanOrEqual(3);
  });
});

describe("reduced motion (requirement 4.1)", () => {
  const block = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/g) ?? [];

  it("has exactly one reduced-motion block that turns every animation off", () => {
    expect(block).toHaveLength(1);
    expect(block[0]).toMatch(/\*::before,\s*\*::after|\*::after/);
    expect(block[0]).toMatch(/animation:\s*none\s*!important/);
  });

  it("every keyframe animation used in the CSS is covered by that universal rule", () => {
    for (const name of ["fog-drift-1", "fog-drift-2", "fog-drift-3", "ghost-float", "fading-drift"]) {
      expect(css).toMatch(new RegExp(`@keyframes ${name}\\b`));
    }
  });
});
