# Project status

Phases 01–04: accepted (tags `phase-0*-accepted`).
Phase 05A (AST parsing and import analysis): delivered, **not yet accepted**.

Working: Tree-sitter parsing of JS/TS in the load worker, relative, alias and workspace-package imports,
links, fan-in sizing, cycles, depth, unresolved imports and parse errors.
Not done from the plan: content-hash cache (every load re-parses).
Resolution limits: tsconfig `extends` and bundler-specific aliases are not read. Other languages have no links.
Open: graph budgets to be re-run on the reference machine.
