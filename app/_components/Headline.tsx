import type { ReactNode } from "react";
import type { Stats } from "../../board/types";
import { formatDay } from "../../scoring/format";
import { COPY, headlineText, staleCount } from "../_lib/copy";
import { Fog } from "./Fog";

/** The page headline with live numbers, from stats.json at build time (requirement 2.1). */
export function Headline({
  totals,
  generatedFor,
  children,
}: Pick<Stats, "totals" | "generatedFor"> & { children?: ReactNode }) {
  const text = headlineText(staleCount(totals), totals.jobs);
  const [count, ...rest] = text.split(" ");

  return (
    <section aria-labelledby="headline" className="relative isolate pb-8 pt-4 sm:pb-10 sm:pt-8">
      <Fog />
      <div aria-hidden="true" className="moon-glow pointer-events-none absolute -z-10" />
      <h1 id="headline" className="max-w-3xl text-balance text-4xl leading-[1.1] text-ink sm:text-5xl">
        <span className="stale-count text-ghost">{count}</span> {rest.join(" ")}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">{COPY.headlineNote}</p>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
        Snapshot of <time dateTime={generatedFor}>{formatDay(generatedFor)}</time>. Open any posting to see the dated
        evidence. You decide what it means.
      </p>

      {children}
    </section>
  );
}
