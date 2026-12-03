import type { BoardState, Stats } from "../../board/types";
import { STATES, STATE_META, formatCount } from "../_lib/copy";
import { nextStatesAfterChip } from "../_lib/stateChips";
import { StateIcon } from "./ScoreBadge";

const COUNT_KEY = { ALIVE: "alive", FADING: "fading", GHOST: "ghost" } as const;
const TONE = { ALIVE: "text-candle", FADING: "text-mist", GHOST: "text-ghost" } as const;

type Props = {
  totals: Stats["totals"];
  /** The job list's current state filter. */
  states: readonly BoardState[];
  /** Called with the new state filter when a chip is clicked. */
  onStatesChange: (next: BoardState[]) => void;
};

/** Alive, Fading and Ghost counts as buttons that set the job list's state filter (requirement 1.3). */
export function StateChips({ totals, states, onStatesChange }: Props) {
  return (
    <div role="group" aria-label="Filter postings by state" className="mt-6 flex flex-wrap gap-3">
      {STATES.map((state) => (
        <button
          key={state}
          type="button"
          aria-pressed={states.includes(state)}
          onClick={() => onStatesChange(nextStatesAfterChip(states, state))}
          className="rounded-xl border border-line-soft bg-surface/70 px-4 py-2.5 text-left transition-colors hover:border-candle aria-pressed:border-candle aria-pressed:bg-surface"
        >
          <span className={`flex items-center gap-2 text-xs ${TONE[state]}`}>
            <StateIcon state={state} className="size-4" />
            {STATE_META[state].label}
          </span>
          <span className="mt-0.5 block text-xl tabular-nums leading-tight text-ink">
            {formatCount(totals[COUNT_KEY[state]])}
          </span>
        </button>
      ))}
    </div>
  );
}
