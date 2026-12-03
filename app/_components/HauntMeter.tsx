import type { BoardState } from "../../board/types";

/** Score bands start at these values. */
export const METER_TICKS = [30, 60] as const;

const FILL_CLASS: Record<BoardState, string> = {
  ALIVE: "bg-candle",
  FADING: "bg-mist",
  GHOST: "bg-ghost",
};

/** Keeps the value inside 0..100. Non-finite input becomes 0. */
export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, score));
}

/**
 * A small 0 to 100 bar, filled to the score, with ticks at 30 and 60.
 * The ticks are shapes, so the bands do not depend on color.
 */
export function HauntMeter({ score, state, className = "" }: { score: number; state: BoardState; className?: string }) {
  const value = clampScore(score);
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value} out of 100`}
      aria-label={`Haunt score ${value} out of 100`}
      data-testid="haunt-meter"
      className={`relative mt-3 h-2 w-full overflow-hidden rounded-full border border-line-soft bg-black/30 ${className}`}
    >
      <div
        data-part="fill"
        className={`h-full ${FILL_CLASS[state]}`}
        style={{ width: `${value}%` }}
        aria-hidden="true"
      />
      {METER_TICKS.map((tick) => (
        <span
          key={tick}
          data-part="tick"
          data-tick={tick}
          aria-hidden="true"
          className="absolute inset-y-0 w-px bg-ink"
          style={{ left: `${tick}%` }}
        />
      ))}
    </div>
  );
}
