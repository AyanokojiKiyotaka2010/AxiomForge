import type { Parsed } from "./parse";

export interface Ref { path: string; index: number }
export interface Call { from: Ref; line: number; text: string; to: Ref | null; status: "resolved" | "probable" | "unresolved" }
export type Locate = (path: string, name: string) => Ref | null;

/** Method names of built-in objects: a lone project method with the same name proves nothing. */
const BUILTIN = new Set("map filter forEach push pop get set add has delete then catch finally toString join split find findIndex reduce some every includes slice splice sort keys values entries log warn error parse stringify replace match test exec call apply bind on close open read write from of".split(" "));

export function resolveCalls(parsed: Map<string, Parsed>, locate: Locate, isExternal: (path: string, spec: string) => boolean, fileFor: (path: string, spec: string) => string | null) {
  const calls: Call[] = [];
  let external = 0;
  const methods = new Map<string, Ref[]>();
  for (const [path, file] of parsed) file.symbols.forEach((s, index) => {
    if (s.kind === "method") (methods.get(s.name) ?? methods.set(s.name, []).get(s.name)!).push({ path, index });
  });

  /** A method of a class or of what it extends. Inherited methods are only probable. */
  const member = (cls: Ref, name: string, seen = new Set<string>()): [Ref, boolean] | null => {
    const file = parsed.get(cls.path)!, owner = file.symbols[cls.index]!;
    for (let i = cls.index + 1; i < file.symbols.length && file.symbols[i]!.depth > owner.depth; i++) {
      const s = file.symbols[i]!;
      if (s.depth === owner.depth + 1 && s.kind === "method" && s.name === name) return [{ path: cls.path, index: i }, false];
    }
    for (const base of owner.extends) {
      const next = locate(cls.path, base);
      if (!next || seen.has(`${next.path}:${next.index}`)) continue;
      seen.add(`${next.path}:${next.index}`);
      const found = member(next, name, seen);
      if (found) return [found[0], true];
    }
    return null;
  };

  for (const [path, file] of parsed) for (const site of file.calls) {
    const from = { path, index: site.from };
    const add = (to: Ref | null, status: Call["status"]) =>
      calls.push({ from, line: site.line, text: site.object ? `${site.object}.${site.name}` : site.name, to, status: to ? status : "unresolved" });
    const enclosingClass = () => {
      const s = file.symbols[site.from];
      for (let i = site.from - 1; s && i >= 0; i--) if (file.symbols[i]!.kind === "class" && file.symbols[i]!.depth < s.depth) return { path, index: i };
      return null;
    };
    const root = site.object?.split(/[.([?]/)[0] ?? site.name;
    const imported = site.local === null && !site.opaque ? file.bindings.find((b) => !b.reexport && b.from && b.local === root) : undefined;

    if (imported && isExternal(path, imported.from!)) { external++; continue; }
    if (site.name === "(computed)") { add(null, "unresolved"); continue; }

    if (site.name === "super" || site.object === "this" || site.object === "super") {
      const cls = enclosingClass();
      if (!cls) { add(null, "unresolved"); continue; }
      if (site.object === "this") {
        const found = member(cls, site.name);
        add(found?.[0] ?? null, found?.[1] ? "probable" : "resolved");
        continue;
      }
      const base = parsed.get(path)!.symbols[cls.index]!.extends[0];
      const parent = base ? locate(path, base) : null;
      if (!parent) { external++; continue; }
      add(site.object ? member(parent, site.name)?.[0] ?? null : parent, "resolved");
      continue;
    }

    if (site.object === null) {
      if (site.local !== null) add({ path, index: site.local }, "resolved");
      else if (site.opaque) add(null, "unresolved");
      else if (imported) add(locate(path, site.name), "resolved");
      else external++;
      continue;
    }

    if (site.object === root) {
      if (imported?.imported === "*") {
        const to = fileFor(path, imported.from!);
        add(to ? locate(to, `*${site.name}`) : null, "resolved");
        continue;
      }
      const target = site.local !== null ? { path, index: site.local } : imported ? locate(path, root) : null;
      if (target && parsed.get(target.path)!.symbols[target.index]!.kind === "class") {
        const found = member(target, site.name);
        add(found?.[0] ?? null, found?.[1] ? "probable" : "resolved");
        continue;
      }
    }
    const same = BUILTIN.has(site.name) ? [] : methods.get(site.name) ?? [];
    if (same.length === 1) add(same[0]!, "probable");
    else if (same.length > 1) add(null, "unresolved");
    else external++;
  }
  return { calls, externalCalls: external };
}

/** Everything that reaches `target`. A chain with any probable step is only probable. */
export function callers(calls: Call[], target: Ref) {
  const key = (r: Ref) => `${r.path}#${r.index}`;
  const found = new Map<string, { ref: Ref; sure: boolean; direct: boolean }>();
  const queue = [{ ref: target, sure: true }];
  for (let i = 0; i < queue.length; i++) for (const c of calls) {
    if (!c.to || key(c.to) !== key(queue[i]!.ref) || key(c.from) === key(target)) continue;
    const sure = queue[i]!.sure && c.status === "resolved", seen = found.get(key(c.from));
    if (seen && (seen.sure || !sure)) continue;
    found.set(key(c.from), { ref: c.from, sure, direct: seen?.direct ?? i === 0 });
    if (c.from.index >= 0) queue.push({ ref: c.from, sure });
  }
  return [...found.values()];
}
