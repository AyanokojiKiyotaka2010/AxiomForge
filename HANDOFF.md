# Handoff

1. User applies the 05A ZIP, runs `npm ci`, `npm run verify`, `npm run perf`, then analyses real repositories.
2. If links look right and budgets pass, merge and tag `phase-05a-accepted`.
3. Next, only after authorisation: Phase 05B (symbol extraction).

`npm ci` copies parser WASM into `apps/web/public/wasm` (ignored by Git).
