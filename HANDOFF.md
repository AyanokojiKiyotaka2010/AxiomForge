# Handoff

1. User applies the 02A ZIP on a branch from merged `main`, runs `npm ci` and `npm run verify`, tries the demo, merges, tags `phase-02a-accepted`.
2. Next, only after authorisation: Phase 02B (cluster hulls, label visibility, minimap, performance benchmarks per PHASE_PLAN.md).
3. `generateDemo(count, seed)` in `apps/web/lib/graph/model.ts` is the seeded generator for benchmarks (edge density may need a parameter).
