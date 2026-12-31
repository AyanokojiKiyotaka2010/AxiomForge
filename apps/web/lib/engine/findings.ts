import type { Deps } from "./deps";

export interface Finding {
  rule: string; status: "confirmed" | "heuristic"; confidence: "high" | "medium" | "low";
  path: string; line: number; message: string; related: string[];
}
export const DEFAULTS = { complexity: 10, nesting: 4, fileLines: 300, fanOut: 12, fanIn: 15 };
export type Thresholds = typeof DEFAULTS;

export const isTest = (path: string) => /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[^/]+$/.test(path);

/** Source files mapped to the test files that import them directly. */
export function testLinks(deps: Deps) {
  const out = new Map<string, string[]>();
  for (const { source, target } of deps.links)
    if (isTest(source) && !isTest(target)) (out.get(target) ?? out.set(target, []).get(target)!).push(source);
  return out;
}

export function findings(deps: Deps, limit: Thresholds = DEFAULTS): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, path: string, line: number, message: string, status: Finding["status"] = "confirmed",
    confidence: Finding["confidence"] = "high", related = [path]) => out.push({ rule, status, confidence, path, line, message, related });
  const called = new Set(deps.calls.flatMap((c) => (c.to ? [`${c.to.path}#${c.to.index}`] : [])));
  const clones = new Map<string, { path: string; line: number; name: string }[]>();

  for (const [path, m] of Object.entries(deps.metrics)) {
    const refs = new Set(m.refs);
    if (m.code > limit.fileLines) add("Large file", path, 1, `${m.code} code lines (limit ${limit.fileLines})`);
    for (const f of m.functions) {
      const s = deps.symbols[path]![f.index]!;
      if (f.complexity > limit.complexity) add("Complex function", path, s.line, `${s.name}: complexity ${f.complexity} (limit ${limit.complexity})`);
      if (f.nesting > limit.nesting) add("Deep nesting", path, s.line, `${s.name}: ${f.nesting} levels (limit ${limit.nesting})`);
      if (f.body) (clones.get(f.body) ?? clones.set(f.body, []).get(f.body)!).push({ path, line: s.line, name: s.name });
      // Methods, exports, anonymous functions and tests can be reached in ways static analysis misses.
      if (f.standalone && s.kind === "function" && !s.exported && !["(anonymous)", "default"].includes(s.name) && !isTest(path) &&
        !refs.has(s.name) && !called.has(`${path}#${f.index}`))
        add("Possibly unused function", path, s.line, `${s.name} is not exported, called or referenced in its file`, "heuristic", "medium");
    }
  }
  for (const group of clones.values()) if (group.length > 1) for (const g of group)
    add("Duplicate function", g.path, g.line, `${g.name}: same tokens as ${group.filter((o) => o !== g).map((o) => `${o.path}:${o.line}`).join(", ")}`,
      "confirmed", "high", [...new Set(group.map((o) => o.path))]);
  const count = (key: "source" | "target") => deps.links.reduce((m, l) => m.set(l[key], (m.get(l[key]) ?? 0) + 1), new Map<string, number>());
  for (const [path, n] of count("source")) if (n > limit.fanOut) add("High fan-out", path, 1, `imports ${n} files (limit ${limit.fanOut})`);
  for (const [path, n] of count("target")) if (n > limit.fanIn) add("High fan-in", path, 1, `imported by ${n} files (limit ${limit.fanIn})`);
  for (const cycle of deps.cycles) add("Import cycle", cycle[0]!, 1, cycle.join(" ↔ "), "confirmed", "high", cycle);
  return out;
}
