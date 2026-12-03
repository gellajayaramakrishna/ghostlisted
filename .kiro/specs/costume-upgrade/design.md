# Design: Costume upgrade

- Fog: `app/_components/Fog.tsx` renders 3 absolutely positioned layers using radial-gradient backgrounds and `@keyframes fog-drift-*` (40s, 60s, 90s, linear, alternate). Placed behind the hero only, `pointer-events: none`, `aria-hidden`.
- Moon glow: a radial gradient behind the headline in `Headline.tsx`.
- State chips: `app/_components/StateChips.tsx`, buttons that call the existing state filter setter in `JobList` (lift the setter or pass a callback). Use `aria-pressed`.
- Ghost hem: CSS `mask-image` with a repeating radial-gradient along the bottom 14px of `.card--ghost`, with a `clip-path` fallback. Float: `@keyframes ghost-float` translateY 0 to -4px, 6s ease-in-out infinite alternate.
- Fading: `filter: saturate(0.6)`, lower surface opacity, `@keyframes fading-drift` translateX 0 to 3px, 9s.
- Alive: top border gradient in candle amber.
- Haunt meter: `app/_components/HauntMeter.tsx`, a `role="meter"` element with `aria-valuemin=0`, `aria-valuemax=100`, `aria-valuenow=score`, ticks at 30 and 60.
- Tombstones: style timeline markers in `HauntingTimeline.tsx` as rounded-top stones with the date inside.
- Reduced motion: one `@media (prefers-reduced-motion: reduce)` block that sets `animation: none` for fog, float and drift.
- Screenshots: a script `scripts/screenshots.mjs` using playwright-core with the installed Google Chrome, run against `npm run start`, saving `docs/screenshots/home-desktop.png`, `home-mobile.png`, `ghost-drawer.png`.
