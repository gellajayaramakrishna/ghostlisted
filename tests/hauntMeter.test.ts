import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HauntMeter, clampScore } from "../app/_components/HauntMeter";
import type { BoardState } from "../board/types";

function render(score: number, state: BoardState = "FADING"): string {
  return renderToStaticMarkup(createElement(HauntMeter, { score, state }));
}

function attr(html: string, name: string): string | undefined {
  return html.match(new RegExp(`${name}="([^"]*)"`))?.[1];
}

describe("HauntMeter", () => {
  it("exposes meter semantics with min 0, max 100 and now = score", () => {
    const html = render(42);
    expect(attr(html, "role")).toBe("meter");
    expect(attr(html, "aria-valuemin")).toBe("0");
    expect(attr(html, "aria-valuemax")).toBe("100");
    expect(attr(html, "aria-valuenow")).toBe("42");
  });

  it("has an accessible label that includes the score", () => {
    expect(attr(render(42), "aria-label")).toBe("Haunt score 42 out of 100");
  });

  it("places ticks at 30% and 60%", () => {
    const html = render(10);
    const ticks = [...html.matchAll(/data-tick="(\d+)"[^>]*style="left:([\d.]+)%"/g)].map((m) => [m[1], m[2]]);
    expect(ticks).toEqual([
      ["30", "30"],
      ["60", "60"],
    ]);
  });

  it("fills to the score, for every state", () => {
    for (const state of ["GHOST", "FADING", "ALIVE"] as const) {
      expect(render(73, state)).toContain('style="width:73%"');
    }
  });

  it("clamps out-of-range and non-finite scores to 0..100", () => {
    expect(clampScore(-5)).toBe(0);
    expect(clampScore(140)).toBe(100);
    expect(clampScore(Number.NaN)).toBe(0);
    const high = render(140);
    expect(attr(high, "aria-valuenow")).toBe("100");
    expect(high).toContain('style="width:100%"');
    const low = render(-5);
    expect(attr(low, "aria-valuenow")).toBe("0");
    expect(low).toContain('style="width:0%"');
  });
});
