import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { analyse } from "../lib/engine/deps";
import { DEFAULTS, findings, testLinks } from "../lib/engine/findings";
import { createParser } from "../lib/engine/parse";

const require = createRequire(join(process.cwd(), "apps/web/package.json"));
let parse: Awaited<ReturnType<typeof createParser>>;
beforeAll(async () => {
  parse = await createParser((file) => file === "tree-sitter.wasm" ? join(dirname(require.resolve("web-tree-sitter")), file)
    : require.resolve(`${file.includes("javascript") ? "tree-sitter-javascript" : "tree-sitter-typescript"}/${file}`));
});
const run = (files: Record<string, string>) =>
  analyse(Object.keys(files), new Map(Object.entries(files).map(([p, t]) => [p, parse(p, t)])), new Map());

it("counts lines, complexity and nesting", () => {
  const m = run({ "a.ts": "// note\n\nfunction f(a: number) {\n  if (a) { for (;;) { if (a && a) {} } } else if (a) {}\n}\n" }).metrics["a.ts"]!;
  expect([m.code, m.comment, m.blank]).toEqual([3, 1, 1]);
  expect([m.functions[0]!.complexity, m.functions[0]!.nesting]).toEqual([6, 3]);
});

const body = "(list: number[]) { let total = 0; for (const item of list) { if (item > 0) total += item * 2; else total -= item; } total = total + 0; return total / list.length; }";

it("reports seeded defects and skips false-positive traps", () => {
  const deps = run({
    "a.ts": `import "./b";\nfunction dead() {}\nfunction passed() {}\nwindow.onload = () => {};\nexport const o = { run: () => 1 };\nexport function api() { [1].map(passed); }\nfunction one${body}\nexport const x = one;`,
    "b.ts": `import "./a";\nexport function two${body}\nexport class C { unusedMethod() {} }`,
    "a.test.ts": `import { api } from "./a";`,
  });
  expect(findings(deps).map((f) => `${f.rule} ${f.path}:${f.line} ${f.status}`).sort()).toEqual([
    "Duplicate function b.ts:2 confirmed", "Import cycle a.ts:1 confirmed", "Possibly unused function a.ts:2 heuristic",
  ].concat("Duplicate function a.ts:7 confirmed").sort());
  expect(testLinks(deps).get("a.ts")).toEqual(["a.test.ts"]);
  expect(findings(deps, { ...DEFAULTS, complexity: 1 }).filter((f) => f.rule === "Complex function")).toHaveLength(2);
});
