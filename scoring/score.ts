import type { HauntState, ScoreResult, ScoringContext, ScoringJob, Signal } from "./types";
import { ageSignal } from "./signals/age";
import { repostSignal } from "./signals/repost";
import { evergreenSignal } from "./signals/evergreen";
import { shrinkingSignal } from "./signals/shrinking";
import { updateChurnSignal } from "./signals/updateChurn";
import { explain } from "./explain";

export const MAX_SCORE = 100;
const FADING_MIN = 30;
const GHOST_MIN = 60;

/** ALIVE 0-29, FADING 30-59, GHOST 60-100. */
export function stateForScore(score: number): HauntState {
  if (score >= GHOST_MIN) return "GHOST";
  if (score >= FADING_MIN) return "FADING";
  return "ALIVE";
}

/** Sum the points of fired signals, capped at 100. */
export function combine(signals: Signal[]): { score: number; state: HauntState } {
  const sum = signals.reduce((total, s) => (s.fired ? total + s.points : total), 0);
  const score = Math.min(MAX_SCORE, sum);
  return { score, state: stateForScore(score) };
}

/** Run every signal for one job and combine them. Pure: `ctx.today` is the clock. */
export function scoreJob(job: ScoringJob, ctx: ScoringContext): ScoreResult {
  const signals = [
    ageSignal(job, ctx),
    repostSignal(job, ctx),
    evergreenSignal(job, ctx),
    shrinkingSignal(job, ctx),
    updateChurnSignal(job, ctx),
  ];
  const { score, state } = combine(signals);
  return { uid: job.uid, score, state, signals, explanation: explain(signals) };
}
