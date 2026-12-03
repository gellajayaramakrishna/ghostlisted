"use client";

import { useCallback, useState } from "react";
import type { BoardJob, CountChange } from "../../board/types";
import { useWatchlist } from "../_lib/useWatchlist";
import { JobCard } from "./JobCard";
import { JobDrawer } from "./JobDrawer";

type Props = {
  jobs: readonly BoardJob[];
  /** The snapshot date, YYYY-MM-DD. */
  today: string;
  /** Open-job count change per company slug, from stats. */
  countChanges: Readonly<Record<string, CountChange | null>>;
};

/** A grid of cards with the detail drawer and save buttons wired up. */
export function JobGrid({ jobs, today, countChanges }: Props) {
  const watch = useWatchlist();
  const [open, setOpen] = useState<{ job: BoardJob; trigger: HTMLElement } | null>(null);

  const onOpen = useCallback((job: BoardJob, trigger: HTMLElement) => setOpen({ job, trigger }), []);
  const onClose = useCallback(() => setOpen(null), []);

  return (
    <>
      <ul role="list" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <li key={job.uid} className="min-w-0">
            <JobCard job={job} today={today} saved={watch.savedUids.has(job.uid)} onToggleSave={watch.toggle} onOpen={onOpen} />
          </li>
        ))}
      </ul>

      {open ? (
        <JobDrawer
          job={open.job}
          today={today}
          countChange={countChanges[open.job.companySlug] ?? null}
          saved={watch.savedUids.has(open.job.uid)}
          onToggleSave={watch.toggle}
          onClose={onClose}
          returnFocusTo={open.trigger}
        />
      ) : null}
    </>
  );
}
