# Tasks: Costume upgrade

- [x] 1. Add the fog layers and moon glow to the home hero, and the faint glow on the stale count. (1.1, 1.2)
- [x] 2. Add `StateChips` to the hero and wire each chip to the job list's state filter. Unit test the wiring. (1.3)
- [x] 3. Restyle GHOST, FADING and ALIVE cards as specified, including the scalloped hem and non-colour cues. (2.1, 2.2, 2.3, 2.5)
- [x] 4. Add `HauntMeter` to every card with correct meter semantics, and a unit test for its values and ticks. (2.4)
- [x] 5. Restyle the drawer timeline markers as tombstones. (3.1)
- [x] 6. Add the reduced-motion block and extend the contrast tests to the new colours. (4.1, 4.2)
- [x] 7. Run npx tsc --noEmit, npm test and npm run build; fix code (not tests) until all pass.
- [x] 8. Start the production server, run `scripts/screenshots.mjs` to save the three screenshots in `docs/screenshots/`, look at them, fix anything that looks broken or cheesy, and re-shoot. Stop the server when done. (5.1)
- [x] 9. Add an optional `displayName` to each entry in `data/companies.json` and use it wherever a company name is shown (board.json, stats.json, the site and MCP output). Do not change uids, history keys or the `name` field, so existing history keeps matching. Fill a proper display name for all 72 companies (for example "Scale AI", "DoorDash", "Riot Games", "Kraken", "MongoDB", "GitLab", "New Relic", "Cockroach Labs", "Grafana Labs", "Epic Games", "OpenAI", "ElevenLabs", "PostHog", "PagerDuty"). Add a test that a missing displayName falls back to `name`. Run tsc and npm test.
