"use client";

import Link from "next/link";
import { memo, type CSSProperties } from "react";
import type { BoardJob } from "../../board/types";
import { COPY, STATE_META, firstDateLabel } from "../_lib/copy";
import { signalLabel } from "../_lib/signalLabels";
import { HauntMeter } from "./HauntMeter";
import { ScoreBadge } from "./ScoreBadge";

export type JobCardProps = {
  job: BoardJob;
  saved: boolean;
  /** The snapshot date, YYYY-MM-DD. Ages are counted up to this day. */
  today: string;
  onToggleSave: (job: BoardJob) => void;
  /** `trigger` is the button that opened the drawer, so focus can return to it. */
  onOpen: (job: BoardJob, trigger: HTMLElement) => void;
};

/** A stable offset per job, so floating cards do not all move in step. */
function driftDelay(uid: string): string {
  let hash = 0;
  for (const char of uid) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `-${(hash % 90) / 10}s`;
}

/** Titles differ by state: crisp for ALIVE, dimmer for FADING, pale for GHOST. */
const TITLE_TONE = { ALIVE: "text-ink", FADING: "text-ink-dim", GHOST: "text-ghost" } as const;

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" focusable="false">
      <path
        d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.6L6 20V5a1 1 0 0 1 1-1z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function JobCardView({ job, saved, today, onToggleSave, onOpen }: JobCardProps) {
  const meta = STATE_META[job.state];
  const style = { "--drift-delay": driftDelay(job.uid) } as CSSProperties;

  return (
    <article className={`card card-${job.state.toLowerCase()}`} style={style} data-state={job.state} data-uid={job.uid}>
      <div className="flex items-start justify-between gap-3">
        <ScoreBadge score={job.score} state={job.state} />
        <button
          type="button"
          onClick={() => onToggleSave(job)}
          aria-pressed={saved}
          aria-label={`Save ${job.title} at ${job.company} to your watchlist`}
          className={`relative z-10 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
            saved
              ? "border-candle bg-candle/15 text-candle"
              : "border-line text-ink hover:border-candle hover:text-candle"
          }`}
        >
          <BookmarkIcon filled={saved} />
          <span aria-hidden="true">{saved ? "Saved" : "Save"}</span>
        </button>
      </div>

      <h3 className={`mt-3 text-lg leading-snug ${TITLE_TONE[job.state]}`}>
        <button
          type="button"
          className="card-link text-left"
          aria-haspopup="dialog"
          onClick={(event) => onOpen(job, event.currentTarget)}
        >
          {job.title}
          <span className="sr-only">
            , {job.company}, {meta.label}, score {job.score}. Opens details.
          </span>
        </button>
      </h3>

      <p className="mt-1 text-sm text-ink-muted">
        <Link href={`/company/${job.companySlug}`} className="relative z-10 text-ink underline decoration-line-soft underline-offset-4 hover:decoration-candle">
          {job.company}
        </Link>
        <span aria-hidden="true"> · </span>
        <span>{job.location || COPY.locationMissing}</span>
      </p>

      <HauntMeter score={job.score} state={job.state} />

      <p className="mt-3 text-xs text-ink-muted">{firstDateLabel(job, today)}</p>

      {job.signals.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Stale signals">
          {job.signals.map((signal) => (
            <li key={signal.id} className="rounded-md border border-line-soft px-2 py-0.5 text-xs text-ink-muted">
              {signalLabel(signal.id)} <span className="tabular-nums text-ink">+{signal.points}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-ink-muted">{COPY.noSignals}</p>
      )}
    </article>
  );
}

export const JobCard = memo(JobCardView);
