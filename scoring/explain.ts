import type { Signal } from "./types";

/**
 * Build the explanation from the fired signals' evidence strings with a fixed
 * template. No LLM, no free-form text.
 */
export function explain(signals: Signal[]): string {
  const fired = signals.filter((s) => s.fired);
  if (fired.length === 0) {
    return "No stale signals were found in the available data.";
  }
  const noun = fired.length === 1 ? "signal" : "signals";
  const lines = fired.map((s) => `- ${s.evidence}`);
  return `${fired.length} stale ${noun} found:\n${lines.join("\n")}`;
}
