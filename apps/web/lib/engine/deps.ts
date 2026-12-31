import type { GraphLink } from "../graph/model";
import { SOURCE, type Parsed } from "./parse";
import { resolveCalls, type Call } from "./resolve-calls";
import type { FileMetrics } from "./metrics";
import type { Sym } from "./symbols";

export interface Target { name: string; path: string | null; line: number }
export interface Heritage { path: string; line: number; name: string; type: "extends" | "implements"; target: Target }

export const isConfig = (path: string) => /(^|\/)(package\.json|[tj]sconfig[^/]*\.json)$/.test(path);
export interface Deps {
  links: GraphLink[]; parsed: number; parseErrors: string[]; unresolved: { from: string; spec: string }[];
  external: number; dynamic: number; cycles: string[][]; depth: number;
  calls: Call[]; externalCalls: number; metrics: Record<string, FileMetrics>;
  symbols: Record<string, Sym[]>; heritage: Heritage[]; sources?: Record<string, string>;
}

const EXT = [".ts", ".tsx", ".d.ts", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts", ".json"];
const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
function join(dir: string, rel: string) {
  const parts = dir ? dir.split("/") : [];
  for (const p of rel.split("/")) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  return parts.join("/");
}

/** JSON with comments and trailing commas, as tsconfig allows. */
interface Config { name?: string; main?: string; types?: string; exports?: string | { "."?: string }; compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> } }
function jsonc(text: string): Config {
  const clean = text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, s) => s ?? "")
    .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, s) => s ?? "");
  try { return JSON.parse(clean); } catch { return {}; }
}

export function analyse(paths: string[], parsed: Map<string, Parsed>, configs: Map<string, string>): Deps {
  const files = new Set(paths);
  const find = (base: string) => {
    const stem = base.replace(/\.(js|jsx|mjs|cjs)$/, "");
    return [base, ...EXT.map((e) => stem + e), ...EXT.map((e) => join(base, `index${e}`))].find((c) => files.has(c));
  };
  const aliases: { scope: string; key: string; targets: string[] }[] = [];
  const packages = new Map<string, { dir: string; entry: string }>();
  for (const [path, text] of configs) {
    const json = jsonc(text), dir = dirOf(path);
    if (path.endsWith("package.json")) {
      const exported = typeof json.exports === "string" ? json.exports : json.exports?.["."];
      if (typeof json.name === "string") packages.set(json.name, { dir, entry: [exported, json.types, json.main].find((v) => typeof v === "string") ?? "" });
    } else {
      const base = join(dir, json.compilerOptions?.baseUrl ?? ".");
      for (const [key, targets] of Object.entries(json.compilerOptions?.paths ?? {}))
        aliases.push({ scope: dir, key, targets: targets.map((t) => (base ? `${base}/${t}` : t)) });
    }
  }
  aliases.sort((a, b) => b.scope.length - a.scope.length || b.key.length - a.key.length);

  /** null = external package, undefined = should exist here but was not found. */
  const resolve = (from: string, spec: string): string | null | undefined => {
    if (spec.startsWith(".")) return find(join(dirOf(from), spec));
    for (const { scope, key, targets } of aliases) {
      if (scope && !from.startsWith(`${scope}/`)) continue;
      const [pre = "", post] = key.split("*");
      if (post === undefined ? spec !== key : !(spec.startsWith(pre) && spec.endsWith(post))) continue;
      const star = post === undefined ? "" : spec.slice(pre.length, spec.length - post.length);
      return targets.map((t) => find(join("", t.replace("*", star)))).find(Boolean);
    }
    const name = spec.split("/").slice(0, spec.startsWith("@") ? 2 : 1).join("/");
    const pkg = packages.get(name);
    if (!pkg) return null;
    const rest = spec.slice(name.length + 1);
    const tries = rest ? [rest, `src/${rest}`] : [pkg.entry, "src/index", "index"].filter(Boolean);
    return tries.map((t) => find(join(pkg.dir, t))).find(Boolean);
  };

  const out: Deps = { links: [], parsed: parsed.size, parseErrors: [], unresolved: [], external: 0, dynamic: 0, cycles: [], depth: 0, symbols: {}, heritage: [], calls: [], externalCalls: 0, metrics: {} };
  const next = new Map<string, Set<string>>();
  for (const [from, file] of parsed) {
    if (file.errors) out.parseErrors.push(from);
    out.dynamic += file.dynamic;
    for (const spec of file.specifiers) {
      const to = resolve(from, spec);
      if (to === null) out.external++;
      else if (to === undefined) out.unresolved.push({ from, spec });
      else if (to !== from) (next.get(from) ?? next.set(from, new Set()).get(from)!).add(to);
    }
  }
  for (const [source, targets] of next) for (const target of targets) out.links.push({ source, target });
  Object.assign(out, cyclesAndDepth(paths, next));

  /** Finds where a type name is declared, following imports and re-exports. */
  const locate = (path: string, name: string, exportedOnly: boolean, seen: Set<string>, kinds = ["class", "interface", "type"]): { path: string; line: number; index: number } | null => {
    const key = `${path}:${name}:${exportedOnly}`, file = parsed.get(path);
    if (!file || seen.has(key)) return null;
    seen.add(key);
    const at = file.symbols.findIndex((s) => s.depth === 0 && kinds.includes(s.kind) &&
      (exportedOnly ? s.exported && (name === "default" ? s.isDefault : s.name === name) : s.name === name));
    if (at >= 0) return { path, line: file.symbols[at]!.line, index: at };
    for (const b of file.bindings) {
      if (!b.from || (exportedOnly ? !b.reexport : b.reexport) || (b.local !== name && b.local !== "*")) continue;
      const to = resolve(path, b.from);
      const found = to ? locate(to, b.local === "*" ? name : b.imported, true, seen, kinds) : null;
      if (found) return found;
    }
    return null;
  };
  // A leading "*" asks for an export of that file, as through a namespace import.
  Object.assign(out, resolveCalls(parsed,
    (path, name) => {
      const found = locate(path, name.replace(/^\*/, ""), name.startsWith("*"), new Set(), ["function", "class"]);
      return found && { path: found.path, index: found.index };
    },
    (path, spec) => resolve(path, spec) === null,
    (path, spec) => resolve(path, spec) ?? null));
  for (const [path, file] of parsed) {
    out.symbols[path] = file.symbols;
    out.metrics[path] = file.metrics;
    for (const s of file.symbols) for (const type of ["extends", "implements"] as const) for (const name of s[type])
      out.heritage.push({ path, line: s.line, name: s.name, type, target: { name, path: null, line: 0, ...locate(path, name, false, new Set()) } });
  }
  return out;
}

/** Iterative Tarjan. Depth is the longest chain of imports, counting each cycle once. */
export function cyclesAndDepth(paths: string[], next: Map<string, Set<string>>) {
  const index = new Map<string, number>(), low = new Map<string, number>(), group = new Map<string, number>();
  const stack: string[] = [], depths: number[] = [], cycles: string[][] = [];
  const visit = (v: string) => {
    index.set(v, index.size); low.set(v, index.get(v)!); stack.push(v);
    return { v, edges: [...(next.get(v) ?? [])], i: 0 };
  };
  for (const root of paths) {
    if (index.has(root)) continue;
    const work = [visit(root)];
    while (work.length) {
      const frame = work[work.length - 1]!, { v } = frame;
      const w = frame.edges[frame.i++];
      if (w !== undefined) {
        if (!index.has(w)) work.push(visit(w));
        else if (!group.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
        continue;
      }
      work.pop();
      const parent = work[work.length - 1]?.v;
      if (parent !== undefined) low.set(parent, Math.min(low.get(parent)!, low.get(v)!));
      if (low.get(v) !== index.get(v)) continue;
      const members = stack.splice(stack.lastIndexOf(v)), id = depths.length;
      for (const m of members) group.set(m, id);
      let depth = 0;
      for (const m of members) for (const t of next.get(m) ?? []) if (group.get(t) !== id) depth = Math.max(depth, depths[group.get(t)!]! + 1);
      depths.push(depth);
      if (members.length > 1) cycles.push(members.sort());
    }
  }
  return { cycles, depth: depths.reduce((a, b) => Math.max(a, b), 0) };
}

export const isSource = (path: string) => SOURCE.test(path);
