import type { BoardState } from "../../board/types";

/**
 * The state filter after a chip is clicked. The chip sets the filter to just
 * that state. Clicking the only active chip again clears the filter.
 */
export function nextStatesAfterChip(current: readonly BoardState[], clicked: BoardState): BoardState[] {
  return current.length === 1 && current[0] === clicked ? [] : [clicked];
}
