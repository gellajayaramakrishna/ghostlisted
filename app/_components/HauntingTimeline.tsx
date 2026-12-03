import { formatDay } from "../../scoring/format";
import type { DisplayEvent } from "../_lib/timelineView";

/** Accent on the stone's rounded top edge. Colour is a secondary cue; the event text says what happened. */
const STONE_ACCENT: Record<DisplayEvent["kind"], string> = {
  "first-published": "border-t-candle",
  "first-seen": "border-t-candle",
  "earlier-posting": "border-t-mist",
  updated: "border-t-ink-muted",
  "company-count": "border-t-ghost",
};

/** The "Haunting history": dated events, oldest first (requirements 3.2, 3.3). */
export function HauntingTimeline({ events }: { events: readonly DisplayEvent[] }) {
  return (
    <ol className="relative ml-1.5 border-l border-line">
      {events.map((event, index) => (
        <li key={`${event.date}-${event.kind}-${index}`} className="relative pb-5 pl-5 last:pb-0">
          <span aria-hidden="true" className="absolute -left-[5px] top-3 size-2.5 rounded-full bg-line" />
          <time
            dateTime={event.date}
            className={`inline-block rounded-t-2xl rounded-b-sm border border-t-2 border-line bg-raised px-3 pb-1 pt-1.5 text-xs font-medium tabular-nums text-ink shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] ${STONE_ACCENT[event.kind]}`}
          >
            {formatDay(event.date)}
          </time>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{event.text}</p>
          {event.url ? (
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-sm text-candle underline decoration-line underline-offset-4 hover:decoration-candle"
            >
              View that posting<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
