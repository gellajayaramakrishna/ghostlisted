import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StateChips } from "../app/_components/StateChips";
import { nextStatesAfterChip } from "../app/_lib/stateChips";

const totals = { jobs: 60, alive: 30, fading: 20, ghost: 10 } as never;

function findButtons(node: ReactNode): ReactElement[] {
  if (Array.isArray(node)) return node.flatMap(findButtons);
  if (typeof node !== "object" || node === null || !("props" in node)) return [];
  const el = node as ReactElement<{ children?: ReactNode }>;
  return [...(el.type === "button" ? [el] : []), ...findButtons(el.props.children)];
}

describe("nextStatesAfterChip (requirement 1.3)", () => {
  it("sets the filter to the clicked state", () => {
    expect(nextStatesAfterChip([], "GHOST")).toEqual(["GHOST"]);
    expect(nextStatesAfterChip(["ALIVE", "FADING"], "FADING")).toEqual(["FADING"]);
  });
  it("clears the filter when the only active chip is clicked again", () => {
    expect(nextStatesAfterChip(["GHOST"], "GHOST")).toEqual([]);
  });
});

describe("StateChips", () => {
  const render = (states: ("ALIVE" | "FADING" | "GHOST")[]) =>
    renderToStaticMarkup(createElement(StateChips, { totals, states, onStatesChange: () => {} }));

  it("shows three chips with counts", () => {
    const html = render([]);
    expect(html.match(/<button/g)).toHaveLength(3);
    for (const text of ["Alive", "Fading", "Ghost", "30", "20", "10"]) expect(html).toContain(text);
  });
  it("marks only the active state as pressed", () => {
    const html = render(["GHOST"]);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });
  it("clicking each chip calls onStatesChange with that state", () => {
    const calls: string[][] = [];
    const tree = StateChips({ totals, states: [], onStatesChange: (next) => calls.push(next) });
    const buttons = findButtons(tree);
    expect(buttons).toHaveLength(3);
    for (const button of buttons) (button.props as { onClick: () => void }).onClick();
    expect(calls).toEqual([["ALIVE"], ["FADING"], ["GHOST"]]);
  });
});
