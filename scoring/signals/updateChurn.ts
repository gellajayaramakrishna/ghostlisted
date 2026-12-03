import { formatDay } from "../format";
import type { ScoringContext, ScoringJob, Signal } from "../types";

const POINTS = 10;

/** A readable date, or the raw text if it cannot be read as one. */
const shown = (value: string): string => (Number.isNaN(Date.parse(value)) ? value : formatDay(value));
const MIN_CHANGES = 3;

/**
 * UPDATE_CHURN: updatedAt changed 3 or more times while the title and
 * description never changed. Changes = distinct updatedAt values minus one.
 */
export function updateChurnSignal(_job: ScoringJob, ctx: ScoringContext): Signal {
  const updates = ctx.entry.updatedAts;
  const changes = Math.max(0, updates.length - 1);
  const contentVersions = ctx.entry.contentHashes.length;
  const contentUnchanged = contentVersions === 1;

  if (changes >= MIN_CHANGES && contentUnchanged) {
    return {
      id: "UPDATE_CHURN",
      fired: true,
      points: POINTS,
      evidence: `The updated date changed ${changes} times (${updates.map(shown).join(", ")}) while the title and description stayed the same.`,
    };
  }

  const reason = !contentUnchanged
    ? `The title or description has ${contentVersions > 1 ? `changed (${contentVersions} versions seen)` : "no recorded versions"}.`
    : `That is fewer than ${MIN_CHANGES}.`;
  return {
    id: "UPDATE_CHURN",
    fired: false,
    points: 0,
    evidence: `The updated date changed ${changes} ${changes === 1 ? "time" : "times"}. ${reason}`,
  };
}
