import type { ScoringContext, ScoringJob, Signal } from "../types";

const POINTS = 15;

export const EVERGREEN_PHRASES = [
  "talent pool",
  "talent community",
  "future opportunities",
  "always looking",
  "talent pipeline",
  "candidate pipeline",
  "evergreen",
  "general application",
] as const;

// Whole phrases only: no letter, digit or underscore may touch either end.
const PATTERNS = EVERGREEN_PHRASES.map((phrase) => ({
  phrase,
  regex: new RegExp(
    `(?<![\\p{L}\\p{N}_])${phrase.split(" ").join("\\s+")}(?![\\p{L}\\p{N}_])`,
    "iu",
  ),
}));

/** The EVERGREEN phrases found in `text`, in EVERGREEN_PHRASES order. */
export function matchEvergreenPhrases(text: string): string[] {
  return PATTERNS.filter(({ regex }) => regex.test(text)).map(({ phrase }) => phrase);
}

/** EVERGREEN WORDING: title or description contains a talent-pool style phrase. */
export function evergreenSignal(job: ScoringJob, _ctx: ScoringContext): Signal {
  const inTitle = new Set<string>(matchEvergreenPhrases(job.title));
  const inDescription = new Set<string>(matchEvergreenPhrases(job.descriptionText));

  const found: string[] = [];
  for (const phrase of EVERGREEN_PHRASES) {
    const places: string[] = [];
    if (inTitle.has(phrase)) places.push("title");
    if (inDescription.has(phrase)) places.push("description");
    if (places.length > 0) found.push(`"${phrase}" (${places.join(" and ")})`);
  }

  if (found.length === 0) {
    return {
      id: "EVERGREEN",
      fired: false,
      points: 0,
      evidence: "No talent-pool style phrases were found in the title or description.",
    };
  }
  return {
    id: "EVERGREEN",
    fired: true,
    points: POINTS,
    evidence: `Wording found: ${found.join(", ")}.`,
  };
}
