import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobGrid } from "../../_components/JobGrid";
import { StateIcon } from "../../_components/ScoreBadge";
import { STATES, STATE_META, formatCount } from "../../_lib/copy";
import { TOP_POSTINGS, mostHauntedFor, sharePercents } from "../../_lib/company";
import { formatDay } from "../../../scoring/format";
import { readBoard, readStats } from "../../_lib/serverData";
import { countChangeText } from "../../_lib/timelineView";

// Only the companies in stats.json get a page. Anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return readStats().companies.map((company) => ({ slug: company.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

const ATS_NAME = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" } as const;
const BAR = { ALIVE: "bg-candle", FADING: "bg-mist", GHOST: "bg-ghost" } as const;
const TONE = { ALIVE: "text-candle", FADING: "text-mist", GHOST: "text-ghost" } as const;
const KEY = { ALIVE: "alive", FADING: "fading", GHOST: "ghost" } as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const company = readStats().companies.find((c) => c.slug === slug);
  return company ? { title: company.name, description: `Stale signals across ${company.name}'s open postings.` } : {};
}

export default async function CompanyPage({ params }: PageProps) {
  const { slug } = await params;
  const company = readStats().companies.find((c) => c.slug === slug);
  if (!company) notFound();

  const top = mostHauntedFor(readBoard().jobs, slug);
  const shares = sharePercents(company.alive, company.fading, company.ghost);
  const summary = STATES.map((state, i) => `${STATE_META[state].label} ${company[KEY[state]]} (${shares[i]}%)`).join(", ");

  return (
    <article className="pt-4 sm:pt-8">
      <header>
        <p className="text-sm text-ink-muted">
          Source: public {ATS_NAME[company.ats]} job board
        </p>
        <h1 className="mt-1 text-4xl leading-tight text-ink sm:text-5xl">{company.name}</h1>
        <p className="mt-3 text-ink-muted">
          <span className="tabular-nums text-ink">{formatCount(company.jobs)}</span> open{" "}
          {company.jobs === 1 ? "posting" : "postings"} in the snapshot of{" "}
          <time dateTime={readStats().generatedFor}>{formatDay(readStats().generatedFor)}</time>.
        </p>
      </header>

      <section aria-labelledby="share-heading" className="mt-8 max-w-3xl">
        <h2 id="share-heading" className="text-xl text-ink">
          How its postings look
        </h2>

        <div
          role="img"
          aria-label={`Share of postings by state: ${summary}`}
          className="mt-4 flex h-3 w-full overflow-hidden rounded-full border border-line-soft bg-surface"
        >
          {STATES.map((state, i) => {
            const width = company.jobs > 0 ? (company[KEY[state]] * 100) / company.jobs : 0;
            return width > 0 ? <div key={state} className={BAR[state]} style={{ width: `${width}%` }} /> : null;
          })}
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          {STATES.map((state, i) => (
            <div key={state} className="rounded-xl border border-line-soft bg-surface/70 px-4 py-3">
              <dt className={`flex items-center gap-2 text-sm ${TONE[state]}`}>
                <StateIcon state={state} className="size-4" />
                {STATE_META[state].label}
              </dt>
              <dd className="mt-1 text-ink">
                <span className="text-2xl tabular-nums">{formatCount(company[KEY[state]])}</span>
                <span className="ml-2 text-sm tabular-nums text-ink-muted">{shares[i]}%</span>
              </dd>
              <dd className="mt-0.5 text-xs text-ink-muted">{STATE_META[state].blurb}</dd>
            </div>
          ))}
        </dl>

        {company.countChange ? (
          <p className="mt-4 text-sm text-ink-muted">{countChangeText(company.name, company.countChange)}</p>
        ) : null}
      </section>

      <section aria-labelledby="top-heading" className="mt-12">
        <h2 id="top-heading" className="text-xl text-ink">
          Most haunted postings
        </h2>
        <p className="mb-5 mt-1 text-sm text-ink-muted">
          The {Math.min(TOP_POSTINGS, company.jobs)} highest scores. Open a card to see the evidence.
        </p>
        <JobGrid jobs={top} today={readStats().generatedFor} countChanges={{ [slug]: company.countChange }} />
      </section>
    </article>
  );
}
