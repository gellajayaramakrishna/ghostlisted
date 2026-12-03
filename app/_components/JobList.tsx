"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import type { BoardJob, BoardState as JobState, CountChange } from "../../board/types";
import { formatDay } from "../../scoring/format";
import { formatCount } from "../_lib/copy";
import { NO_FILTERS, filterJobs, hasFilters, type Filters as FilterState } from "../_lib/filters";
import { PAGE_SIZE, hasMore, visibleJobs } from "../_lib/paginate";
import { DEFAULT_SORT, sortJobs, type SortKey } from "../_lib/sort";
import { useWatchlist } from "../_lib/useWatchlist";
import { Filters, type CompanyOption } from "./Filters";
import { JobGrid } from "./JobGrid";
import { Tabs, tabButtonId, tabPanelId } from "./Tabs";

export type CompanyInfo = CompanyOption & { countChange: CountChange | null };

type BoardState = { status: "loading" } | { status: "error" } | { status: "ready"; jobs: BoardJob[] };

const NO_JOBS: BoardJob[] = [];
const PREFIX = "home";

function isBoardPayload(value: unknown): value is { jobs: BoardJob[] } {
  return typeof value === "object" && value !== null && Array.isArray((value as { jobs?: unknown }).jobs);
}

/** Fetch /board.json once. `retry` tries again after a failure (requirement 2.10). */
function useBoard() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<BoardState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetch("/board.json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<unknown>;
      })
      .then((data) => {
        if (!isBoardPayload(data)) throw new Error("Unexpected board format");
        setState({ status: "ready", jobs: data.jobs });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}

function Skeleton() {
  return (
    <div role="status" className="mt-6">
      <p className="mb-4 text-sm text-ink-muted">Loading postings…</p>
      <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-44 animate-pulse rounded-2xl border border-line-soft bg-surface/60" />
        ))}
      </div>
    </div>
  );
}

type JobListProps = {
  companies: readonly CompanyInfo[];
  today: string;
  /** The state filter, owned by the parent so the hero chips can set it. */
  states: readonly JobState[];
  onStatesChange: (next: JobState[]) => void;
};

export function JobList({ companies, today, states, onStatesChange }: JobListProps) {
  const { state, retry } = useBoard();
  const watch = useWatchlist();
  const [tab, setTab] = useState<"all" | "watchlist">("all");
  const [otherFilters, setOtherFilters] = useState<FilterState>(NO_FILTERS);
  const filters = useMemo<FilterState>(() => ({ ...otherFilters, states }), [otherFilters, states]);
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT);
  const [pages, setPages] = useState(1);

  // Typing stays responsive while 13,000+ postings are filtered.
  const deferredFilters = useDeferredValue(filters);
  const jobs = state.status === "ready" ? state.jobs : NO_JOBS;
  const filtered = useMemo(() => filterJobs(jobs, deferredFilters), [jobs, deferredFilters]);
  const sorted = useMemo(() => sortJobs(filtered, sort), [filtered, sort]);
  const visible = useMemo(() => visibleJobs(sorted, pages), [sorted, pages]);

  const countChanges = useMemo(
    () => Object.fromEntries(companies.map((company) => [company.slug, company.countChange])),
    [companies],
  );
  const byUid = useMemo(() => new Map(jobs.map((job) => [job.uid, job])), [jobs]);

  const changeFilters = (next: FilterState) => {
    setOtherFilters(next);
    if (next.states !== states) onStatesChange([...next.states]);
    setPages(1);
  };
  // A chip in the hero can change the state filter, so start from page 1 again.
  useEffect(() => setPages(1), [states]);
  const changeSort = (next: SortKey) => {
    setSort(next);
    setPages(1);
  };

  const ready = state.status === "ready";
  const savedFound = watch.items.flatMap((item) => byUid.get(item.uid) ?? []);
  const savedMissing = ready ? watch.items.filter((item) => !byUid.has(item.uid)) : watch.items;

  return (
    <section aria-labelledby="browse-heading" className="mt-2">
      <h2 id="browse-heading" className="sr-only">
        Browse postings
      </h2>

      <Tabs
        prefix={PREFIX}
        label="Postings"
        selected={tab}
        onSelect={(id) => setTab(id as "all" | "watchlist")}
        tabs={[
          { id: "all", label: "All postings" },
          { id: "watchlist", label: `Your watchlist (${watch.items.length})` },
        ]}
      />

      <div
        role="tabpanel"
        id={tabPanelId(PREFIX, "all")}
        aria-labelledby={tabButtonId(PREFIX, "all")}
        hidden={tab !== "all"}
        className="pt-6"
      >
        {tab === "all" ? (
          <>
            <Filters
              filters={filters}
              onChange={changeFilters}
              sort={sort}
              onSortChange={changeSort}
              companies={companies}
              matching={ready ? filtered.length : null}
              total={ready ? jobs.length : null}
            />

            {state.status === "loading" ? <Skeleton /> : null}

            {state.status === "error" ? (
              <div role="alert" className="mt-6 rounded-2xl border border-line bg-surface/70 p-6">
                <p className="text-ink">We could not load the postings.</p>
                <p className="mt-1 text-sm text-ink-muted">Check your connection and try again.</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-4 rounded-lg bg-candle px-4 py-2 text-sm font-semibold text-night hover:opacity-90"
                >
                  Try again
                </button>
              </div>
            ) : null}

            {ready && sorted.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-line-soft bg-surface/70 p-8 text-center">
                <p className="text-ink">No postings match these filters.</p>
                {hasFilters(filters) ? (
                  <button
                    type="button"
                    onClick={() => changeFilters(NO_FILTERS)}
                    className="mt-4 rounded-lg border border-line px-4 py-2 text-sm text-ink hover:border-candle hover:text-candle"
                  >
                    Clear filters
                  </button>
                ) : null}
              </div>
            ) : null}

            {ready && sorted.length > 0 ? (
              <div className="mt-6">
                <JobGrid jobs={visible} today={today} countChanges={countChanges} />
                <div className="mt-8 flex flex-col items-center gap-3">
                  <p role="status" aria-live="polite" className="text-sm text-ink-muted">
                    Showing {formatCount(visible.length)} of {formatCount(sorted.length)}
                  </p>
                  {hasMore(sorted.length, pages) ? (
                    <button
                      type="button"
                      onClick={() => setPages((n) => n + 1)}
                      className="rounded-lg border border-line px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-candle hover:text-candle"
                    >
                      Show {formatCount(Math.min(PAGE_SIZE, sorted.length - visible.length))} more
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <div
        role="tabpanel"
        id={tabPanelId(PREFIX, "watchlist")}
        aria-labelledby={tabButtonId(PREFIX, "watchlist")}
        hidden={tab !== "watchlist"}
        className="pt-6"
      >
        {tab === "watchlist" ? (
          <>
            {!watch.persistent ? (
              <p role="status" className="mb-4 rounded-xl border border-line bg-surface/70 p-4 text-sm text-ink-muted">
                This browser is not letting us store your saved jobs, so they will be lost when you leave this page.
              </p>
            ) : null}

            {watch.items.length === 0 ? (
              <div className="rounded-2xl border border-line-soft bg-surface/70 p-8 text-center">
                <p className="text-ink">Nothing saved yet.</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Use Save on any posting. Saved jobs stay in this browser and are never sent anywhere.
                </p>
              </div>
            ) : null}

            {state.status === "loading" && watch.items.length > 0 ? <Skeleton /> : null}

            {savedFound.length > 0 ? <JobGrid jobs={savedFound} today={today} countChanges={countChanges} /> : null}

            {savedMissing.length > 0 && state.status !== "loading" ? (
              <section aria-labelledby="missing-heading" className={savedFound.length > 0 ? "mt-10" : ""}>
                <h3 id="missing-heading" className="mb-3 text-lg text-ink">
                  {ready ? "No longer in the latest data" : "Saved postings"}
                </h3>
                <ul role="list" className="space-y-3">
                  {savedMissing.map((item) => (
                    <li
                      key={item.uid}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-soft bg-surface/70 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-ink underline decoration-line underline-offset-4 hover:decoration-candle"
                        >
                          {item.title}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                        <p className="mt-0.5 text-sm text-ink-muted">
                          {item.company} · saved {formatDay(item.savedAt.slice(0, 10))}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => watch.remove(item.uid)}
                        aria-label={`Remove ${item.title} from your watchlist`}
                        className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:border-candle hover:text-candle"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
