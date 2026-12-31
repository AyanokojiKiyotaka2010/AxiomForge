import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { analyse } from "../lib/engine/deps";
import { createParser } from "../lib/engine/parse";
import { callers } from "../lib/engine/resolve-calls";

const require = createRequire(join(process.cwd(), "apps/web/package.json"));
let parse: Awaited<ReturnType<typeof createParser>>;
beforeAll(async () => {
  parse = await createParser((file) => file === "tree-sitter.wasm" ? join(dirname(require.resolve("web-tree-sitter")), file)
    : require.resolve(`${file.includes("javascript") ? "tree-sitter-javascript" : "tree-sitter-typescript"}/${file}`));
});
const run = (files: Record<string, string>) =>
  analyse(Object.keys(files), new Map(Object.entries(files).map(([p, t]) => [p, parse(p, t)])), new Map());
const view = (files: Record<string, string>) => {
  const deps = run(files);
  return deps.calls.map((c) => `${c.text} ${c.status}${c.to ? ` ${c.to.path}:${deps.symbols[c.to.path]![c.to.index]!.name}` : ""}`);
};

it("follows aliases, re-exports and namespaces", () => {
  expect(view({
    "lib.ts": "export function real() {}\nexport class K { static make() {} }",
    "index.ts": `export { real as renamed } from "./lib"; export * from "./lib";`,
    "a.ts": `import { renamed as go, K } from "./index"; import * as ns from "./lib"; import { x } from "react";
function f() { go(); ns.real(); K.make(); new K(); x(); setTimeout(f); }`,
  })).toEqual(["go resolved lib.ts:real", "ns.real resolved lib.ts:real", "K.make resolved lib.ts:make", "K resolved lib.ts:K"]);
});

it("never confirms shadowed, dynamic or ambiguous calls", () => {
  expect(view({
    "a.ts": `import { save } from "./b";
function f(save: () => void) { save(); }
function g() { const save = () => 1; save(); }
function h(o: any, k: string) { o[k](); o.run(); o.unique(); }`,
    "b.ts": "export function save() {}\nclass A { run() {} unique() {} }\nclass B { run() {} }",
  })).toEqual(["save unresolved", "save resolved a.ts:save", "(computed) unresolved", "o.run unresolved", "o.unique probable b.ts:unique"]);
});

it("finds transitive callers and keeps the weakest confidence", () => {
  const deps = run({ "a.ts": "function leaf() {}\nfunction mid() { leaf(); }\nfunction top() { mid(); }" });
  expect(callers(deps.calls, { path: "a.ts", index: 0 }).map((c) => [c.ref.index, c.direct, c.sure])).toEqual([[1, true, true], [2, false, true]]);
});
