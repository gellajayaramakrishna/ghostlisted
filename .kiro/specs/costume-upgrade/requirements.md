# Requirements: Costume upgrade

Goal: make the haunting unforgettable at first glance, as the Costume Contest asks, while every spooky element still does a job (shows state, draws the eye to evidence). Keep everything readable: WCAG AA contrast, keyboard use, and `prefers-reduced-motion` must keep working.

## 1. Home hero

1.1 The hero shall have layered, slowly moving fog (pure CSS, two or three translucent layers at different speeds) and a soft moon glow behind the headline.

1.2 The stale count in the headline ("X of Y tracked postings look stale") shall glow faintly in the ghost colour.

1.3 The hero shall show three state chips (Alive, Fading, Ghost) with their counts; clicking a chip shall set the state filter of the job list to that state.

## 2. Cards

2.1 GHOST cards shall look like a ghost: pale, cool, translucent surface with an inner glow, a scalloped "sheet" hem along the bottom edge (CSS mask or clip-path), and a slow float (about 6 seconds, a few pixels).

2.2 FADING cards shall be visibly dimmer and slightly desaturated with a gentle horizontal drift.

2.3 ALIVE cards shall stay solid and crisp, with a warm candle-light top edge.

2.4 Every card shall show a small "haunt meter": a 0 to 100 bar with tick marks at 30 and 60, filled to the score, labelled with the score for screen readers.

2.5 The three states shall be distinguishable without colour (shape: hem, opacity, icon) for colour-blind users.

## 3. Drawer

3.1 The haunting history timeline shall show each dated event as a small tombstone marker with the date engraved on it, keeping the text readable.

## 4. Motion and accessibility

4.1 While `prefers-reduced-motion: reduce` is set, the system shall stop fog movement, floating and drifting, and keep all static styling.

4.2 All text on the new surfaces shall meet WCAG AA contrast; extend the existing contrast tests to the new ghost-card and hero colours.

## 5. Proof

5.1 The system shall produce screenshots of the home page at 1280 px and 375 px wide, and of an open ghost drawer, saved as PNG files in `docs/screenshots/`, for the README and the Devpost gallery.
