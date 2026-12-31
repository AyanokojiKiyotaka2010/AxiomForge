# Axiom Forge: Phase Plan (revision 2)

**Status: APPROVED. Phase 06 delivered, awaiting your acceptance.**

## Starting point

- At planning time there was no application code or Git repository.
- The build environment has Node 22 and npm 10. Docker, PostgreSQL and Redis were not found.
- CodeFlow is MIT licensed. Axiom Forge will use its own implementation and identity.

## Visual reference

Your CodeFlow screenshot is authoritative: Overview, Files and Recents tabs, a graph minimap, and the three-panel composition are required. The screenshot file is not currently available to the build, so attach it before Phase 01 for visual comparison. The image in CodeFlow's repository lacks these elements, but its source code (commit b70af01) has all three tabs and a minimap.

## Planning decisions

1. **Name:** Axiom Forge ("CODE ATLAS" treated as an older name).
2. **Browser first:** through Phase 11 there is no database, queue, sign-in or paid service.
3. **Deterministic engine:** `packages/engine` has no AI dependency. AI reads its results and never overwrites them.
4. **Modules:** `apps/web`, `packages/contracts`, `packages/engine`; then `packages/ai` (07), `packages/db` (12), `apps/worker` (14), `packages/patch` (18), `packages/sandbox` (19).
5. **Local AI first:** basic investigation (07) runs on local or public repositories. Hosted and persistent AI is separate (17).
6. **Human approval:** no patch is delivered without it; nothing is auto-merged.
7. **GitHub archives** are fetched through a small Next.js server route.
8. **Churn mode** waits for Git history (10).

9. **Sigma.js 3.0** is pinned; moving to 4.x would be a separate, tested change.

## Core data contracts

`RepositorySnapshot` → `FileNode`, `SymbolNode`, `DependencyEdge` (kind, confidence) → `Finding` (category, severity, status, evidence with path and lines) → `AnalysisResult` (engine version, metrics, limitations). Later: `Investigation`, `Patch`, `ValidationRun`, `Approval`, `PullRequest`, `AuditEvent`.

## Git continuity

- Phase 01 creates `main` with an initial commit of `.gitignore` and a README, then branches from it.
- Each later branch starts from `main` **after** the previous phase was accepted and merged. No stacked branches.
- **Accepted** means: criteria passed, you reviewed it, and you merged it. You then tag it `phase-NN-accepted`.
- At the start of each phase the tag and `HANDOFF.md` are checked against `main`. A public repository can be cloned here; for a private one, upload a ZIP of merged `main` and the output of `git log -1`.
- Commit hashes are created on your machine. Each delivery gives the exact commit message and commands.
- ZIPs have the repository root at the top level and exclude `.git`.

Delivery commands (each delivery fills in the real values; run one line at a time and stop on any error):

```powershell
git status                      # must be clean
git switch main
git pull --ff-only
git switch -c <branch>
git rm -r -q .                  # removes tracked files only, so deletions carry over
Expand-Archive -Path "$HOME\Downloads\<zip>" -DestinationPath . -Force
npm ci
npm run verify
git add -A
git diff --cached --check
git commit -m "<message>"
git push -u origin <branch>
```

After you accept the phase:

```powershell
git switch main
git pull --ff-only
git merge --no-ff <branch>
git tag phase-NN-accepted
git push origin main --tags
```

Phase 01 also includes one-time `git init -b main`, initial commit and remote commands.

## Delivery rules for every phase and subphase

- **Gate:** lint, type check, unit tests, production build and the phase's own acceptance criteria pass. Anything not run is reported as not run.
- **Your machine:** where a check can only run there (performance, Docker, Ollama), the phase stays "pending verification" until you report the result.
- **Deliverables:** `Axiom-Forge-Phase-NN-Name.zip` (complete source, lockfile, tests, docs, `.env.example`, no secrets), verified before delivery; branch, commit message, PowerShell commands; updated `PROJECT_STATUS.md`, `PHASE_PLAN.md`, `HANDOFF.md`, `CHANGELOG.md`.
- **Size:** S, M, L are relative. No phase is guaranteed to fit one Free-plan session.

## Graph performance tests (introduced in 02B)

Seeded graphs, 1710×860 viewport, production build, median of 3 runs. The reference machine is yours, with CPU, GPU, RAM and browser recorded. These are proposed budgets, not measurements.

| Measure | 500 nodes / 1,500 edges | 2,000 / 6,000 | 5,000 / 15,000 |
|---|---|---|---|
| First graph render | ≤ 1 s | ≤ 2 s | ≤ 5 s |
| Layout settled | ≤ 2 s | ≤ 5 s | ≤ 15 s |
| Frame time while pan/zoom (95th percentile) | ≤ 20 ms | ≤ 33 ms | ≤ 50 ms |
| Selection highlight (95th percentile) | ≤ 50 ms | ≤ 100 ms | ≤ 200 ms |
| Minimap click to viewport update | ≤ 50 ms | ≤ 100 ms | ≤ 200 ms |
| Longest main-thread block during layout | ≤ 100 ms | ≤ 100 ms | ≤ 200 ms |
| JavaScript heap (Chromium) | ≤ 150 MB | ≤ 300 MB | ≤ 600 MB |

The first two columns are gating; the third is gating unless you agree a recorded exception. A 10,000 / 30,000 run is reported only. The build environment has no confirmed GPU, so frame-time results from it do not count. Later graph changes rerun these tests. A budget is changed only with your approval.

## Changes from revision 1

- 20 phases become 27 phases and subphases.
- **Order:** local AI moves from 13 to 07, ahead of health, security, history and Python.
- **Dependencies:** AI no longer needs persistence or private GitHub. Patch generation needs local AI and jobs, not private access. Persistence now needs 06 and 07, not history and export. Findings need call resolution.
- **Splits:** graph (M into M + M), parsing (L into M + M + L), infrastructure (L into three M), private access and scanners (L into two M), AI (M into M + M). Graph, private access and AI splits keep sessions small and dependencies clean.
- **Complexity:** splitting adds some integration and delivery work. The 05C call-resolution subphase stays Large.
- **Scope:** nothing removed. Git setup, performance budgets and browser-local AI setup are added.
- **First useful release:** 06. **First AI release:** 07.

## Overview

| # | Phase | Size | Depends on | Revision 1 |
|---|---|---|---|---|
| 01 | Foundation and workspace shell | S | Nothing | 01 (S) |
| 02A | Graph rendering and interaction | M | 01 | 02 (M), split |
| 02B | Clusters, minimap and performance | M | 02A | 02 (M), split |
| 03 | Local ingestion | M | 02B | 03 (M) |
| 04 | Public GitHub ingestion | M | 03 | 04 (M) |
| 05A | AST parsing and import analysis | M | 04 | 05 (L), split |
| 05B | Symbol extraction | M | 05A | 05 (L), split |
| 05C | Function-call resolution | L | 05B | 05 (L), split |
| 06 | Metrics and findings | M | 05C | 06 (M) |
| 07 | Local AI investigation | M | 06 | 13 (M), basic part, moved earlier |
| 08 | Health, layers and blast radius | M | 06 | 07 (M) |
| 09 | Security and patterns | M | 06 | 08 (M) |
| 10 | History, code view and export | M | 08, 09 | 09 (M) |
| 10B | GitHub sync | M | 04, 10 | New |
| 11 | Python support | M | 06 | 10 (M) |
| 12 | Persistence | M | 06, 07 | 11 (L), split |
| 13 | Authentication and user isolation | M | 12 | 11 (L), split |
| 14 | Background jobs | M | 12, 13 | 11 (L), split |
| 15 | Private repositories | M | 13, 14 | 12 (L), split |
| 16 | External scanners | M | 14 | 12 (L), split |
| 17 | Persistent and hosted AI workflows | M | 07, 14 | 13 (M), hosted part |
| 18 | Patch generation and review | M | 07, 14 | 14 (M) |
| 19 | Isolated validation | L | 14, 18 | 15 (L) |
| 20 | Pull-request delivery | M | 15, 19 | 16 (M) |
| 21 | Triggers and incremental analysis | L | 14, 15 | 17 (L) |
| 22 | Trends, impact and counterfactuals | M | 21 | 18 (M) |
| 23 | Additional languages | L | 11 | 19 (L) |
| 24 | Hardening and release | M | All earlier phases | 20 (M) |

---

## Phase 01: Foundation and workspace shell (S)

- **Objective:** A running, typed project with the dark three-panel layout.
- **Features:** Git repository with `main`; header, repository input, sidebar tabs (Overview, Files, Recents), graph area with a marked minimap position, inspector tabs (Issues, Patterns, Security, Actions), honest empty and "not configured" states, tablet drawers.
- **Tasks:** Initialise Git and `main`; `.gitignore`, `.gitattributes` for line endings; a single `npm run verify` gate; workspaces, design tokens, layout components, first contracts.
- **Depends on:** Nothing.
- **Files:** root config, `apps/web/app`, `components/layout`, `packages/contracts`.
- **Backend/database:** None.
- **Tests:** Input parsing (URL and `owner/repo`), tab switching, render smoke test.
- **Accept when:** `main` exists and the phase branch starts from it; layout matches the reference at 1710×860 and works at tablet width; every unbuilt control is visibly disabled; `npm run verify` passes from a fresh install.
- **Risks:** Dependency version incompatibilities.
- **Delivery:** `Axiom-Forge-Phase-01-Foundation.zip` · `feat/phase-01-foundation` · `feat(phase-01): establish application foundation`

## Phase 02A: Graph rendering and interaction (M)

- **Objective:** A usable central graph on clearly labelled DEMO DATA.
- **Features:** Sigma.js and Graphology, FOLDER mode, zoom, pan, fit, reset, drag, hover, selection, multi-select, incoming/outgoing highlighting, isolate, hide disconnected, search, counters, keyboard shortcuts.
- **Tasks:** Graph store; worker layout; selection sync with inspector; seeded graph generator.
- **Depends on:** 01.
- **Files:** `components/graph`, `lib/graph`, `demo/`.
- **Backend/database:** None.
- **Tests:** Graph construction, neighbour queries, filters, deterministic generator.
- **Accept when:** Every listed control works; the demo label is always visible.
- **Risks:** WebGL differences between machines.
- **Delivery:** `Axiom-Forge-Phase-02A-Graph-Interaction.zip` · `feat/phase-02a-graph-interaction` · `feat(phase-02a): add interactive architecture graph`

## Phase 02B: Clusters, minimap and performance (M)

- **Objective:** Match the reference composition and measure graph performance.
- **Features:** Directory cluster hulls, label visibility by zoom and importance, interactive minimap with viewport box.
- **Tasks:** Hull and minimap layers; performance marks; automated benchmark script.
- **Depends on:** 02A.
- **Files:** `components/graph`, `perf/`, `docs/performance.md`.
- **Backend/database:** None.
- **Tests:** Minimap coordinate mapping; the performance tests defined above.
- **Accept when:** Minimap click and drag move the viewport and follow layout and selection; gating performance budgets pass on the reference machine.
- **Risks:** Hull and label drawing may break frame budgets.
- **Delivery:** `Axiom-Forge-Phase-02B-Graph-Minimap-Performance.zip` · `feat/phase-02b-graph-minimap-performance` · `feat(phase-02b): add minimap, clusters and performance tests`

## Phase 03: Local ingestion (M)

- **Objective:** Real files replace demo data.
- **Features:** Folder selection with fallback upload, ZIP input, exclusions, binary and size filters, language detection, line counts, file tree, coverage report, cancel.
- **Tasks:** Loader interface; worker pipeline; virtualised tree.
- **Depends on:** 02B.
- **Files:** `engine/loaders`, `engine/files`, `components/explorer`.
- **Backend/database:** None.
- **Tests:** Fixture folders and ZIPs, including hostile paths and oversized archives.
- **Accept when:** A real project shows its true tree and counts; every skipped file has a reason; no file content leaves the browser.
- **Risks:** Memory use on large projects; browser API differences.
- **Delivery:** `Axiom-Forge-Phase-03-Local-Ingestion.zip` · `feat/phase-03-local-ingestion` · `feat(phase-03): implement local project ingestion`

## Phase 04: Public GitHub ingestion (M)

- **Objective:** Analyse a public repository from its URL.
- **Features:** URL or shorthand, branch, commit SHA, metadata, rate-limit messages, retry, Recents tab contents (local, can be cleared).
- **Tasks:** Server route with host allowlist and size limits; GitHub loader reusing the Phase 03 pipeline.
- **Depends on:** 03.
- **Files:** `app/api/github`, `engine/loaders/github`.
- **Backend/database:** Server routes only.
- **Tests:** Mocked API responses, rate limit, not found, too large; one live repository check.
- **Accept when:** The commit SHA and coverage are shown; failures are explained; partial results are marked partial.
- **Risks:** Unauthenticated API limits; hosting limits on large downloads.
- **Delivery:** `Axiom-Forge-Phase-04-GitHub.zip` · `feat/phase-04-github` · `feat(phase-04): implement public repository ingestion`

## Phase 05A: AST parsing and import analysis (M)

- **Objective:** A real file-level dependency graph.
- **Features:** Tree-sitter for JS, TS, JSX, TSX; static, dynamic and CommonJS imports; re-exports; path aliases; fan-in, fan-out, cycles, depth; parse errors and unresolved imports reported.
- **Tasks:** Parser adapter in a worker; import resolver; content-hash cache.
- **Depends on:** 04.
- **Files:** `engine/parse`, `engine/deps`.
- **Backend/database:** None.
- **Tests:** Fixtures with expected imports, edges and cycles.
- **Accept when:** Fixture edges match exactly; uncomputed dependencies are labelled; graph budgets still pass.
- **Risks:** Unusual build tool resolution rules.
- **Delivery:** `Axiom-Forge-Phase-05A-Imports.zip` · `feat/phase-05a-imports` · `feat(phase-05a): add AST parsing and import analysis`

## Phase 05B: Symbol extraction (M)

- **Objective:** Know what each file defines and exports.
- **Features:** Functions, methods, classes, interfaces, exports, inheritance and implementation edges, line ranges, symbol drill-down and search.
- **Tasks:** Symbol queries; symbol model; drill-down view.
- **Depends on:** 05A.
- **Files:** `engine/symbols`, `components/graph`.
- **Backend/database:** None.
- **Tests:** Fixtures with expected symbols and ranges, including anonymous and nested functions.
- **Accept when:** Fixture symbols match exactly; every symbol links to its source lines.
- **Risks:** Naming anonymous and generated symbols.
- **Delivery:** `Axiom-Forge-Phase-05B-Symbols.zip` · `feat/phase-05b-symbols` · `feat(phase-05b): add symbol extraction`

## Phase 05C: Function-call resolution (L)

- **Objective:** Connect callers to callees with stated confidence.
- **Features:** Calls within and across files, direct and transitive callers, resolved / probable / unresolved labels.
- **Tasks:** Scope-aware binding through imports and exports; method-call heuristics.
- **Depends on:** 05B.
- **Files:** `engine/calls`.
- **Backend/database:** None.
- **Tests:** Fixtures for aliases, re-exports, shadowing, dynamic calls.
- **Accept when:** Unambiguous fixture calls resolve correctly; ambiguous calls are never shown as confirmed; resolution rate is reported.
- **Risks:** Calls on objects cannot always be resolved without type information. Highest correctness risk in the early phases.
- **Delivery:** `Axiom-Forge-Phase-05C-Calls.zip` · `feat/phase-05c-calls` · `feat(phase-05c): add function call resolution`

## Phase 06: Metrics and findings (M)

- **Objective:** Evidence-backed issues.
- **Features:** Line breakdown, complexity, nesting, unused functions, duplicate code, large files, coupling, cycles, test-to-source links; Issues tab with graph highlighting and source lines.
- **Tasks:** Documented metric definitions; configurable thresholds; finding model.
- **Depends on:** 05C.
- **Files:** `engine/metrics`, `engine/findings`, `components/issues`, `docs/metrics.md`.
- **Backend/database:** None.
- **Tests:** Fixtures with deliberate defects and known false-positive traps.
- **Accept when:** Every finding has a status, confidence, path and line.
- **Risks:** False "unused" results from dynamic usage and framework entry points.
- **Delivery:** `Axiom-Forge-Phase-06-Findings.zip` · `feat/phase-06-findings` · `feat(phase-06): add code metrics and findings`

## Phase 07: Local AI investigation (M)

- **Objective:** Investigate a real finding in a local or public repository with a local model.
- **Features:** Provider interface, Ollama adapter, context compiler, cited explanation and root cause, solution comparison, plan, cancel. Results last for the session and can be exported as Markdown.
- **Tasks:** Bounded retrieval; secret redaction; untrusted-content handling; output validation; browser-to-Ollama connection with setup guidance.
- **Depends on:** 06. No database, queue, sign-in or private GitHub integration.
- **Files:** `packages/ai`, `components/investigation`.
- **Backend/database:** None.
- **Tests:** Context selection, redaction, prompt-injection fixtures, bad model output, no model configured; one live Ollama run.
- **Accept when:** Cited paths and lines are checked against the source; no code goes to a remote provider; without a model the app says so and still works.
- **Risks:** Ollama must allow the app's origin and some browsers restrict local connections. Small models may give weak results.
- **Delivery:** `Axiom-Forge-Phase-07-Local-AI.zip` · `feat/phase-07-local-ai` · `feat(phase-07): add local AI investigation`

## Phase 08: Health, layers and blast radius (M)

- **Objective:** Explain overall quality and change impact.
- **Features:** Health dimensions with configurable weights and grade; LAYER mode with manual correction; BLAST mode with direct and transitive dependents and affected tests.
- **Tasks:** Scoring model; layer classifier; reverse-graph traversal.
- **Depends on:** 06.
- **Files:** `engine/health`, `engine/layers`, `engine/impact`.
- **Backend/database:** None.
- **Tests:** Score calculations, missing dimensions, traversal on known graphs.
- **Accept when:** Each score shows its formula; unmeasured dimensions say "unavailable"; incomplete coverage gives a provisional score.
- **Risks:** Score weights are judgement calls and will be documented as such.
- **Delivery:** `Axiom-Forge-Phase-08-Health-Impact.zip` · `feat/phase-08-health-impact` · `feat(phase-08): add health score, layers and blast radius`

## Phase 09: Security and patterns (M)

- **Objective:** Security warnings and pattern detection without external tools.
- **Features:** Built-in rules (secrets, eval, injection, XSS, weak crypto, sensitive logs); OSV dependency lookup (opt-in, sends package names and versions); design patterns and anti-patterns.
- **Tasks:** Rule registry; secret redaction at source; detectors with evidence.
- **Depends on:** 06.
- **Files:** `engine/security`, `engine/patterns`.
- **Backend/database:** OSV server route.
- **Tests:** Vulnerable and safe fixtures; assert secrets never appear in output.
- **Accept when:** Warnings are distinct from confirmed issues; redaction tests pass.
- **Risks:** Regex and AST rules miss data-flow issues. This is stated in the UI.
- **Delivery:** `Axiom-Forge-Phase-09-Security-Patterns.zip` · `feat/phase-09-security-patterns` · `feat(phase-09): add security and pattern analysis`

## Phase 10: History, code view and export (M)

- **Objective:** Complete the CodeFlow baseline.
- **Features:** CHURN mode, contributors per file, activity heatmap, CODE mode with cards, basic pull-request impact view, command palette, JSON, Markdown, CSV and SVG export.
- **Tasks:** Bounded commit history loader; code viewer; report builders.
- **Depends on:** 08, 09.
- **Files:** `engine/history`, `components/code`, `engine/export`.
- **Backend/database:** More GitHub routes.
- **Tests:** History aggregation, export snapshots, secret-free exports.
- **Accept when:** History limits are disclosed; reports include SHA, coverage and limitations.
- **Risks:** Per-file history uses many API calls; may require a token.
- **Delivery:** `Axiom-Forge-Phase-10-History-Export.zip` · `feat/phase-10-history-export` · `feat(phase-10): add history, code view and exports`

## Phase 10B: GitHub sync (M)

- **Objective:** Keep a loaded repository current and show what changed. Read-only; never pushes.
- **Features:** Newer-commit notice, one-click refresh to the latest commit, compare two commits (files, dependencies, calls).
- **Depends on:** 04, 10.
- **Accept when:** A new commit on the branch is detected; comparison matches `git diff --name-status`.
- **Delivery:** `Axiom-Forge-Phase-10B-GitHub-Sync.zip` · `feat/phase-10b-github-sync` · `feat(phase-10b): add GitHub sync`

## Phase 11: Python support (M)

- **Objective:** A second language, proving the adapter design.
- **Features:** Python symbols, imports, calls, metrics and security rules.
- **Tasks:** Python adapter and resolver.
- **Depends on:** 06.
- **Files:** `engine/parse/python`.
- **Backend/database:** None.
- **Tests:** Python fixtures.
- **Accept when:** Python projects produce graphs and findings with stated confidence.
- **Risks:** Dynamic imports.
- **Delivery:** `Axiom-Forge-Phase-11-Python.zip` · `feat/phase-11-python` · `feat(phase-11): add Python analysis`

## Phase 12: Persistence (M)

- **Objective:** Store immutable analysis snapshots and investigations.
- **Features:** Save and reopen analyses, history in Recents, delete data. Single local user, server bound to localhost.
- **Tasks:** PostgreSQL and Drizzle schema with an owner column from the start; migrations; Docker Compose for the database.
- **Depends on:** 06, 07.
- **Files:** `packages/db`, `docker-compose.yml`.
- **Backend/database:** Repositories, sessions, snapshots, nodes, edges, findings, investigations.
- **Tests:** Migrations, round trip, immutability.
- **Accept when:** A reopened snapshot matches the original; browser-only mode works without a database.
- **Risks:** Needs Docker Desktop on your machine.
- **Delivery:** `Axiom-Forge-Phase-12-Persistence.zip` · `feat/phase-12-persistence` · `feat(phase-12): persist analysis snapshots`

## Phase 13: Authentication and user isolation (M)

- **Objective:** Protect stored data before anything is shared or hosted.
- **Features:** GitHub sign-in for identity only, sessions, sign-out, ownership checks, CSRF protection, rate limiting, audit events.
- **Tasks:** Session handling; authorisation layer on every data endpoint.
- **Depends on:** 12.
- **Files:** `server/auth`.
- **Backend/database:** Users, sessions, audit events.
- **Tests:** Cross-user access attempts on every endpoint; expired and forged sessions.
- **Accept when:** One user cannot read or change another's data.
- **Risks:** You must register a GitHub OAuth app.
- **Delivery:** `Axiom-Forge-Phase-13-Authentication.zip` · `feat/phase-13-authentication` · `feat(phase-13): add authentication and user isolation`

## Phase 14: Background jobs (M)

- **Objective:** Run long work outside web requests.
- **Features:** Job status, progress, cancel, retry, Actions tab.
- **Tasks:** Redis and BullMQ; separate worker; idempotent jobs.
- **Depends on:** 12, 13.
- **Files:** `apps/worker`, `server/queues`.
- **Backend/database:** Job records; Redis service.
- **Tests:** Job lifecycle, worker crash, retry, cancel, ownership.
- **Accept when:** Jobs survive a web restart and are visible only to their owner.
- **Risks:** Cancelling a running parse cleanly.
- **Delivery:** `Axiom-Forge-Phase-14-Background-Jobs.zip` · `feat/phase-14-background-jobs` · `feat(phase-14): add background job processing`

## Phase 15: Private repositories (M)

- **Objective:** Least-privilege access to private code.
- **Features:** GitHub App with read-only permission, installation flow, short-lived tokens.
- **Tasks:** Repository access checks; token handling; reuse the existing loader.
- **Depends on:** 13, 14.
- **Files:** `server/github`.
- **Backend/database:** Installations and permissions.
- **Tests:** Authorisation, revoked access, token leakage.
- **Accept when:** Access is checked on every endpoint; no tokens in the browser or logs.
- **Risks:** You must register the GitHub App.
- **Delivery:** `Axiom-Forge-Phase-15-GitHub-App.zip` · `feat/phase-15-github-app` · `feat(phase-15): add private repository access`

## Phase 16: External scanners (M)

- **Objective:** Stronger security evidence.
- **Features:** Semgrep and Gitleaks adapters, merged with built-in findings.
- **Tasks:** Containerised scanners; output parsing; deduplication; secret redaction.
- **Depends on:** 14.
- **Files:** `worker/scanners`.
- **Backend/database:** Scanner runs.
- **Tests:** Recorded outputs, redaction, one live run of each scanner.
- **Accept when:** Findings name their scanner; secret values are never stored.
- **Risks:** Scanner setup on Windows goes through containers.
- **Delivery:** `Axiom-Forge-Phase-16-Scanners.zip` · `feat/phase-16-scanners` · `feat(phase-16): integrate external scanners`

## Phase 17: Persistent and hosted AI workflows (M)

- **Objective:** Queued, stored and shareable-by-owner AI investigations.
- **Features:** Investigation jobs and history, optional OpenAI-compatible providers with explicit consent, server-side key storage, usage limits, private repositories.
- **Tasks:** Move orchestration to the worker, reusing `packages/ai` unchanged where possible.
- **Depends on:** 07, 14. Private repository support also needs 15.
- **Files:** `worker/ai`, `server/ai`.
- **Backend/database:** AI jobs, consent records, encrypted provider settings.
- **Tests:** Consent refusal, key leakage, isolation between users.
- **Accept when:** No code is sent remotely without recorded consent.
- **Risks:** Protecting stored provider keys.
- **Delivery:** `Axiom-Forge-Phase-17-Hosted-AI.zip` · `feat/phase-17-hosted-ai` · `feat(phase-17): add persistent hosted AI workflows`

## Phase 18: Patch generation and review (M)

- **Objective:** Reviewable candidate changes, never applied to your branch.
- **Features:** Isolated worktree, patch with rationale and risk, side-by-side diff, approve, reject, revise, download.
- **Tasks:** Patch engine; path guards; rollback; review agent.
- **Depends on:** 07, 14. Works on public and local repositories; a local project must be supplied to the local worker.
- **Files:** `packages/patch`, `components/review`.
- **Backend/database:** Patches, patch files, approvals.
- **Tests:** Apply and rollback; reject path traversal and unexpected files.
- **Accept when:** Every patch records its base commit and source finding; unvalidated patches are labelled.
- **Risks:** Invalid or oversized model patches.
- **Delivery:** `Axiom-Forge-Phase-18-Patches.zip` · `feat/phase-18-patches` · `feat(phase-18): add patch generation and review`

## Phase 19: Isolated validation (L)

- **Objective:** Run tests and checks safely and compare with the baseline.
- **Features:** Ephemeral non-root containers, no network by default, resource limits, timeouts, command allowlist, logs, regression comparison.
- **Tasks:** Sandbox runner; ecosystem detection; a separate, controlled dependency-install step.
- **Depends on:** 14, 18.
- **Files:** `packages/sandbox`, `worker/validation`.
- **Backend/database:** Validation runs.
- **Tests:** Escape attempts (network, filesystem, secrets), timeouts, baseline comparison.
- **Accept when:** Isolation tests pass on a real Docker host; a new failure blocks approval.
- **Risks:** Highest security risk. Containers are not a perfect boundary for hostile code.
- **Delivery:** `Axiom-Forge-Phase-19-Validation.zip` · `feat/phase-19-validation` · `feat(phase-19): add isolated patch validation`

## Phase 20: Pull-request delivery (M)

- **Objective:** Turn an approved, validated patch into a pull request.
- **Features:** Separate opt-in write permission, new branch, pull request with validation summary, no auto-merge.
- **Tasks:** Approval checks; stale-base detection; audit trail.
- **Depends on:** 15, 19.
- **Files:** `server/pull-requests`.
- **Backend/database:** Pull requests table.
- **Tests:** Full workflow from finding to pull request; refusal without approval.
- **Accept when:** A real pull request is created in a test repository you choose; the default branch is untouched.
- **Risks:** Permission and branch-protection differences.
- **Delivery:** `Axiom-Forge-Phase-20-Pull-Requests.zip` · `feat/phase-20-pull-requests` · `feat(phase-20): add pull request delivery`

## Phase 21: Triggers and incremental analysis (L)

- **Objective:** Reanalyse only what changed.
- **Features:** Signed webhooks, scheduled scans, impacted-subgraph analysis.
- **Tasks:** Signature checks; duplicate delivery handling; cache invalidation.
- **Depends on:** 14, 15.
- **Files:** `server/webhooks`, `engine/incremental`.
- **Backend/database:** Scheduled scans, webhook deliveries.
- **Tests:** Incremental result equals a full scan; forged webhooks rejected.
- **Accept when:** A real commit triggers an update.
- **Risks:** Webhooks need a public address or tunnel.
- **Delivery:** `Axiom-Forge-Phase-21-Continuous-Analysis.zip` · `feat/phase-21-continuous-analysis` · `feat(phase-21): add continuous incremental analysis`

## Phase 22: Trends, impact and counterfactuals (M)

- **Objective:** Show how the repository evolves.
- **Features:** Health, complexity, security, dependency and debt trends; introduced and resolved issues; patch outcomes; pull-request impact; "what if I remove or move this module?"
- **Tasks:** Snapshot comparison; finding identity across commits; graph simulation.
- **Depends on:** 21.
- **Files:** `engine/evolution`, `components/charts`.
- **Backend/database:** Analysis history.
- **Tests:** Known before-and-after snapshots.
- **Accept when:** Calculated results and speculation are labelled separately; debt effort is marked as an estimate.
- **Risks:** Renames break issue tracking.
- **Delivery:** `Axiom-Forge-Phase-22-Evolution.zip` · `feat/phase-22-evolution` · `feat(phase-22): add trends and impact analysis`

## Phase 23: Additional languages (L)

- **Objective:** Java, C, C++, Go, Rust, PHP, Ruby.
- **Features:** One adapter per language, delivered in subphases (23A onward).
- **Tasks:** Grammar, resolver, fixtures for each.
- **Depends on:** 11.
- **Files:** `engine/parse/<language>`.
- **Backend/database:** None.
- **Tests:** Per-language fixtures.
- **Accept when:** Each language states its support level.
- **Risks:** C and C++ include resolution.
- **Delivery:** `Axiom-Forge-Phase-23-Languages.zip` · `feat/phase-23-languages` · `feat(phase-23): add further language adapters`

## Phase 24: Hardening and release (M)

- **Objective:** A deployable, documented product.
- **Features:** End-to-end tests, rate limiting, logging, PDF reports, settings, performance measurements, local and cloud deployment.
- **Tasks:** Security review; load checks; deployment guides.
- **Depends on:** All earlier phases.
- **Files:** `e2e/`, `deploy/`, `docs/`.
- **Backend/database:** Index tuning.
- **Tests:** Complete workflow and recovery tests.
- **Accept when:** The specification's acceptance criteria are checked one by one, with gaps listed.
- **Risks:** Gaps found late. Per-phase security tests reduce this.
- **Delivery:** `Axiom-Forge-Phase-24-Release.zip` · `feat/phase-24-release` · `chore(phase-24): harden and document release`

---

## What needs your machine or accounts

| From phase | Requirement |
|---|---|
| 01 | Node 22, Git, a GitHub repository |
| 02B | Running the performance tests |
| 07 | Ollama and a downloaded model |
| 12 | Docker Desktop |
| 13 | A GitHub OAuth app |
| 15 | A GitHub App |
| 20 | A test repository you can write to |
| 21 | A public address or tunnel for webhooks |

## Continuity between sessions

The build environment does not keep files between sessions. After each phase, push to GitHub. To resume, give the repository URL if it is public, or upload the latest ZIP if it is private. Do not paste access tokens into the chat.

Resume prompt:

> Resume Axiom Forge. Here is the latest repository. Read PROJECT_STATUS.md, PHASE_PLAN.md and HANDOFF.md, check the Git state, verify the last completed phase, then continue the approved phase only.
