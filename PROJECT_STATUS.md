# Project status

Phases 01–05B: accepted (tags `phase-0*-accepted`).
Phase 05C (function-call resolution): delivered, **not yet accepted**.

Working: calls within and across files through imports, aliases, re-exports and namespaces, scope shadowing,
class members, JSX component use, direct and transitive callers, resolved / probable / unresolved labels.
Limits: no type information, so most object method calls are probable or unresolved. Functions passed as
values are not calls. Method calls with no project method of that name are counted as built-in.
