"use client";

import { useId } from "react";
import { NO_FILTERS, hasFilters, type Filters as FilterState } from "../_lib/filters";
import { STATES, STATE_META, formatCount } from "../_lib/copy";
import type { SortKey } from "../_lib/sort";
import type { BoardState } from "../../board/types";
import { StateIcon } from "./ScoreBadge";

export type CompanyOption = { slug: string; name: string; jobs: number };

type Props = {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  sort: SortKey;
  onSortChange: (next: SortKey) => void;
  companies: readonly CompanyOption[];
  /** Postings that match the filters, or null while the board is loading. */
  matching: number | null;
  /** All postings, or null while the board is loading. */
  total: number | null;
};

const FIELD =
  "w-full rounded-lg border border-line bg-night px-3 py-2 text-sm text-ink placeholder:text-ink-muted";
const LABEL = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-ink-muted";

const SORT_LABELS: Record<SortKey, string> = { "most-haunted": "Most haunted", newest: "Newest" };

export function Filters({ filters, onChange, sort, onSortChange, companies, matching, total }: Props) {
  const id = useId();
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });
  const toggleState = (state: BoardState) =>
    set({
      states: filters.states.includes(state) ? filters.states.filter((s) => s !== state) : [...filters.states, state],
    });

  const filtered = hasFilters(filters);
  const count =
    matching === null || total === null
      ? ""
      : filtered
        ? `${formatCount(matching)} of ${formatCount(total)} postings match`
        : `${formatCount(total)} postings`;

  return (
    <form
      role="search"
      aria-label="Filter postings"
      onSubmit={(event) => event.preventDefault()}
      className="rounded-2xl border border-line-soft bg-raised/70 p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor={`${id}-text`} className={LABEL}>
            Search title or company
          </label>
          <input
            id={`${id}-text`}
            type="search"
            value={filters.text}
            onChange={(event) => set({ text: event.target.value })}
            placeholder="for example: stripe engineer"
            autoComplete="off"
            spellCheck={false}
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor={`${id}-company`} className={LABEL}>
            Company
          </label>
          <select
            id={`${id}-company`}
            value={filters.company}
            onChange={(event) => set({ company: event.target.value })}
            className={FIELD}
          >
            <option value="">All companies</option>
            {companies.map((company) => (
              <option key={company.slug} value={company.slug}>
                {company.name} ({formatCount(company.jobs)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-location`} className={LABEL}>
            Location contains
          </label>
          <input
            id={`${id}-location`}
            type="text"
            value={filters.location}
            onChange={(event) => set({ location: event.target.value })}
            placeholder="for example: remote, berlin"
            autoComplete="off"
            spellCheck={false}
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor={`${id}-sort`} className={LABEL}>
            Sort by
          </label>
          <select
            id={`${id}-sort`}
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortKey)}
            className={FIELD}
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <fieldset className="min-w-0">
          <legend className={LABEL}>Show states</legend>
          <div className="flex flex-wrap gap-2">
            {STATES.map((state) => {
              const on = filters.states.includes(state);
              return (
                <label
                  key={state}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-candle ${
                    on ? "border-candle bg-candle/12 text-ink" : "border-line text-ink-muted hover:text-ink"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleState(state)}
                    className="size-4 accent-candle"
                  />
                  <StateIcon state={state} className="size-3.5" />
                  {STATE_META[state].label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex items-center gap-4">
          {/* Announced politely when the count changes (requirement 2.3). */}
          <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-ink-muted">
            {count}
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={() => onChange(NO_FILTERS)}
              className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink transition-colors hover:border-candle hover:text-candle"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
