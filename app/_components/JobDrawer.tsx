"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { BoardJob, CountChange } from "../../board/types";
import { COPY, firstDateLabel } from "../_lib/copy";
import { signalLabel } from "../_lib/signalLabels";
import { withCompanyCount } from "../_lib/timelineView";
import { HauntingTimeline } from "./HauntingTimeline";
import { ScoreBadge } from "./ScoreBadge";

type Props = {
  job: BoardJob;
  /** The snapshot date, YYYY-MM-DD. */
  today: string;
  /** The company's open-job count change, from stats. */
  countChange: CountChange | null;
  saved: boolean;
  onToggleSave: (job: BoardJob) => void;
  onClose: () => void;
  /** The element that opened the drawer. Focus goes back to it on close. */
  returnFocusTo: HTMLElement | null;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The job detail drawer (requirements 3.1 to 3.6). It is a modal dialog:
 * the rest of the page is made inert, the page behind cannot scroll, Tab stays
 * inside, Escape closes it, and focus returns to the card that opened it.
 */
export function JobDrawer({ job, today, countChange, saved, onToggleSave, onClose, returnFocusTo }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const events = useMemo(() => withCompanyCount(job.timeline, job.company, countChange), [job, countChange]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const inerted: Element[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child.hasAttribute("data-drawer-root") || child.hasAttribute("inert")) continue;
      child.setAttribute("inert", "");
      inerted.push(child);
    }

    panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      for (const child of inerted) child.removeAttribute("inert");
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !panel.current) return;

    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const heading = "text-xs font-semibold uppercase tracking-wider text-ink-muted";

  return createPortal(
    <div data-drawer-root onKeyDown={onKeyDown}>
      <div className="drawer-backdrop fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="drawer-panel fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col overflow-y-auto border-l border-line-soft bg-raised shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line-soft px-5 py-4 sm:px-6">
          <ScoreBadge score={job.score} state={job.state} />
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink transition-colors hover:border-candle hover:text-candle"
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" focusable="false">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Close<span className="sr-only"> details</span>
          </button>
        </div>

        <div className="flex-1 space-y-7 px-5 py-6 sm:px-6">
          <header>
            <h2 id={titleId} className="text-2xl leading-snug text-ink">
              {job.title}
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              <Link href={`/company/${job.companySlug}`} className="text-ink underline decoration-line underline-offset-4 hover:decoration-candle">
                {job.company}
              </Link>
              <span aria-hidden="true"> · </span>
              {job.location || COPY.locationMissing}
            </p>
            <p className="mt-1 text-xs text-ink-muted">{firstDateLabel(job, today)}</p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-candle px-4 py-2 text-sm font-semibold text-night transition-opacity hover:opacity-90"
              >
                View original posting
                <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" focusable="false">
                  <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
              <button
                type="button"
                onClick={() => onToggleSave(job)}
                aria-pressed={saved}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                  saved ? "border-candle bg-candle/15 text-candle" : "border-line text-ink hover:border-candle hover:text-candle"
                }`}
              >
                {saved ? "Saved to your watchlist" : "Save to your watchlist"}
              </button>
            </div>
          </header>

          <section aria-labelledby={`${titleId}-plain`}>
            <h3 id={`${titleId}-plain`} className={heading}>
              In plain words
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{job.explanation}</p>
          </section>

          <section aria-labelledby={`${titleId}-evidence`}>
            <h3 id={`${titleId}-evidence`} className={heading}>
              Evidence
            </h3>
            {job.signals.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {job.signals.map((signal) => (
                  <li key={signal.id} className="rounded-xl border border-line-soft bg-surface/70 p-3.5">
                    <p className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink">
                      {signalLabel(signal.id)}
                      <span className="tabular-nums text-candle">+{signal.points}</span>
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{signal.evidence}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">{COPY.noSignals}</p>
            )}
          </section>

          <section aria-labelledby={`${titleId}-history`}>
            <h3 id={`${titleId}-history`} className={heading}>
              Haunting history
            </h3>
            <div className="mt-3">
              <HauntingTimeline events={events} />
            </div>
          </section>

          <p className="border-t border-line-soft pt-4 text-xs leading-relaxed text-ink-muted">
            This is evidence from public job boards, not a verdict. A posting can stay listed for many ordinary
            reasons.{" "}
            <Link href="/about" className="text-ink underline decoration-line underline-offset-4 hover:decoration-candle">
              How the score works
            </Link>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
