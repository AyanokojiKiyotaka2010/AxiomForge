import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { analyse } from "../lib/engine/deps";
import { createParser } from "../lib/engine/parse";

const require = createRequire(join(process.cwd(), "apps/web/package.json"));
let parse: Awaited<ReturnType<typeof createParser>>;
beforeAll(async () => {
  parse = await createParser((file) => file === "tree-sitter.wasm" ? join(dirname(require.resolve("web-tree-sitter")), file)
    : require.resolve(`${file.includes("javascript") ? "tree-sitter-javascript" : "tree-sitter-typescript"}/${file}`));
});

it("lists symbols with ranges, including nested and anonymous functions", () => {
  const code = `export function outer() {
  const inner = () => 1;
  [1].map((n) => n);
}
export class A extends B<string> implements I {
  run() {}
}
interface I extends J {}
export default () => 0;
const later = function () {};
export { later };`;
  const list = parse("x.ts", code).symbols;
  expect(list.map((s) => [s.name, s.kind, s.line, s.end, s.depth, s.exported])).toEqual([
    ["outer", "function", 1, 4, 0, true], ["inner", "function", 2, 2, 1, false], ["(anonymous)", "function", 3, 3, 1, false],
    ["A", "class", 5, 7, 0, true], ["run", "method", 6, 6, 1, false], ["I", "interface", 8, 8, 0, false],
    ["default", "function", 9, 9, 0, true], ["later", "function", 10, 10, 0, true],
  ]);
  expect([list[3]!.extends, list[3]!.implements, list[5]!.extends]).toEqual([["B"], ["I"], ["J"]]);
});

it("links inheritance across files and through re-exports", () => {
  const files = {
    "base.ts": "export class Base {}\nexport interface Shape {}",
    "index.ts": `export * from "./base";`,
    "a.ts": `import { Base as B, Shape } from "./index";\nexport class A extends B implements Shape, Missing {}`,
  };
  const deps = analyse(Object.keys(files), new Map(Object.entries(files).map(([p, t]) => [p, parse(p, t)])), new Map());
  expect(deps.heritage.map((h) => [h.name, h.type, h.target.name, h.target.path, h.target.line])).toEqual([
    ["A", "extends", "B", "base.ts", 1], ["A", "implements", "Shape", "base.ts", 2], ["A", "implements", "Missing", null, 0],
  ]);
});
