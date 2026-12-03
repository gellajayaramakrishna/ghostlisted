import type { BoardState } from "../../board/types";
import { STATE_META } from "../_lib/copy";

/** A small icon per state, so the state never depends on color alone. */
export function StateIcon({ state, className = "size-4" }: { state: BoardState; className?: string }) {
  const common = { viewBox: "0 0 24 24", "aria-hidden": true, focusable: false, className } as const;

  if (state === "ALIVE") {
    // A candle flame.
    return (
      <svg {...common} fill="currentColor">
        <path d="M12 2.5c.9 3.3 5.5 5.6 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2.1 1-3.4 2.1-4.5.2 1.5.9 2.3 1.9 2.5-.6-3.2-.1-5.6 1.5-8.2z" />
      </svg>
    );
  }
  if (state === "FADING") {
    // A half-filled circle.
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" />
      </svg>
    );
  }
  // A ghost outline.
  return (
    <svg {...common}>
      <path
        d="M12 3a7 7 0 0 0-7 7v10.5l2.33-2 2.33 2 2.34-2 2.33 2 2.34-2 .33.3V10a7 7 0 0 0-7-7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="10.5" r="1.25" fill="currentColor" />
      <circle cx="14.5" cy="10.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

const BADGE_CLASS: Record<BoardState, string> = {
  ALIVE: "text-candle border-candle/50 bg-candle/12",
  FADING: "text-mist border-mist/50 bg-mist/12",
  GHOST: "text-ghost border-ghost/50 bg-ghost/12",
};

/** Score and state label, with an icon. Screen readers get the full sentence. */
export function ScoreBadge({ score, state, className = "" }: { score: number; state: BoardState; className?: string }) {
  const meta = STATE_META[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${BADGE_CLASS[state]} ${className}`}
      data-state={state}
    >
      <StateIcon state={state} />
      <span className="sr-only">Haunt score </span>
      <span className="tabular-nums">{score}</span>
      <span className="sr-only"> out of 100, </span>
      <span aria-hidden="true">·</span>
      <span>{meta.label}</span>
    </span>
  );
}
