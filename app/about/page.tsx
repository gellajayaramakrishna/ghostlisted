import type { Metadata } from "next";
import Link from "next/link";
import { formatDay } from "../../scoring/format";
import { EVERGREEN_PHRASES } from "../../scoring/signals/evergreen";
import { StateIcon } from "../_components/ScoreBadge";
import { SCORE_CAP, STATES, STATE_META } from "../_lib/copy";
import { readStats } from "../_lib/serverData";
import { SIGNAL_INFO } from "../_lib/signalLabels";

export const metadata: Metadata = {
  title: "How it works",
  description: "How Ghostlisted scores job postings from dated evidence, and what it never claims.",
};

const TONE = { ALIVE: "text-candle", FADING: "text-mist", GHOST: "text-ghost" } as const;
const H2 = "mt-12 text-2xl text-ink";
const P = "mt-3 leading-relaxed text-ink-muted";

export default function AboutPage() {
  const { generatedFor } = readStats();

  return (
    <article className="max-w-3xl pt-4 sm:pt-8">
      <h1 className="text-4xl leading-tight text-ink sm:text-5xl">How Ghostlisted works</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Every day we read the public job boards of well-known companies and keep a dated snapshot. From those snapshots we
        score each posting using evidence you can check. Live postings look solid. Postings with stale signals fade into
        ghosts.
      </p>

      <h2 className={H2}>How the score works</h2>
      <p className={P}>
        Each signal below adds points when its evidence is present. The points add up, capped at {SCORE_CAP}. No
        guessing and no AI is involved: the same data always gives the same score.
      </p>

      <div className="mt-5 overflow-x-auto rounded-xl border border-line-soft">
        <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
          <caption className="sr-only">Signals and the points each one adds</caption>
          <thead className="bg-raised text-ink">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Signal
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                What we look at
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {SIGNAL_INFO.map((signal) => (
              <tr key={signal.id} className="border-t border-line-soft align-top">
                <th scope="row" className="px-4 py-3 font-medium text-ink">
                  {signal.label}
                </th>
                <td className="px-4 py-3 leading-relaxed text-ink-muted">{signal.summary}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink">
                  <ul>
                    {signal.rules.map((rule) => (
                      <li key={rule.when} className="whitespace-nowrap">
                        <span className="text-ink-muted">{signal.rules.length > 1 ? `${rule.when}: ` : ""}</span>
                        {rule.points}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={P}>
        Talent-pool wording means one of these phrases, in any capitalization:{" "}
        {EVERGREEN_PHRASES.map((phrase) => `“${phrase}”`).join(", ")}.
      </p>

      <h3 className="mt-8 text-lg text-ink">What the states mean</h3>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {STATES.map((state) => (
          <li key={state} className="rounded-xl border border-line-soft bg-surface/70 px-4 py-3">
            <p className={`flex items-center gap-2 font-medium ${TONE[state]}`}>
              <StateIcon state={state} className="size-4" />
              {STATE_META[state].label}
            </p>
            <p className="mt-1 text-sm tabular-nums text-ink">
              Score {STATE_META[state].min} to {STATE_META[state].max}
            </p>
            <p className="mt-0.5 text-sm text-ink-muted">{STATE_META[state].blurb}</p>
          </li>
        ))}
      </ul>

      <h2 className={H2}>What we never claim</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-muted marker:text-line">
        <li>We never accuse a company of dishonesty, and we never call a posting illegitimate.</li>
        <li>
          A score is a way to sort evidence, not a verdict. Postings stay listed for many ordinary reasons: slow hiring,
          rolling hiring, a role that changed hands, or a board that is rarely tidied.
        </li>
        <li>Every flag shows its evidence, with dates, counts and a link to the original posting. You decide what it means.</li>
      </ul>

      <h2 className={H2}>Known limits</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-muted marker:text-line">
        <li>
          When a board gives no publish date, a posting&apos;s age counts from the day we first saw it. That can make a
          posting look younger than it is.
        </li>
        <li>Ashby&apos;s date can be a re-publish date, so we word it as &ldquo;published on&rdquo;.</li>
        <li>
          Signals that need history (earlier postings, shrinking companies and repeated updates) become more complete as
          daily snapshots accumulate.
        </li>
        <li>We only cover the companies listed in our data. A missing company says nothing about its postings.</li>
      </ul>

      <h2 className={H2}>Where the data comes from</h2>
      <p className={P}>
        Public job boards hosted on Greenhouse, Lever and Ashby. Nothing is scraped from behind a login. We read each
        board at most twice a second and refresh the data once a day. The latest snapshot is from{" "}
        <time dateTime={generatedFor} className="text-ink">
          {formatDay(generatedFor)}
        </time>
        .
      </p>

      <h2 className={H2}>Privacy</h2>
      <p className={P}>
        There are no accounts and no tracking. Jobs you save are kept only in this browser, and nothing about them is
        sent anywhere.
      </p>

      <p className="mt-12">
        <Link href="/" className="text-ink underline decoration-line underline-offset-4 hover:decoration-candle">
          Back to the postings
        </Link>
      </p>
    </article>
  );
}
