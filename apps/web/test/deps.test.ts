import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { analyse } from "../lib/engine/deps";
import { createParser, type Parsed } from "../lib/engine/parse";

const require = createRequire(join(process.cwd(), "apps/web/package.json"));
let parse: Awaited<ReturnType<typeof createParser>>;
beforeAll(async () => {
  const at = (file: string) => file === "tree-sitter.wasm" ? join(dirname(require.resolve("web-tree-sitter")), file)
    : require.resolve(`${file.includes("javascript") ? "tree-sitter-javascript" : "tree-sitter-typescript"}/${file}`);
  parse = await createParser(at);
});

it("reads every import form and ignores comments and strings", () => {
  const code = `import a from "./a"; import type { T } from "./t"; export * from "./b"; export { c } from "./c";
const d = require("./d"); import("./e"); import f = require("./f"); import(name);
// import x from "./no"
const s = 'require("./no2")';`;
  const r = parse("x.ts", code);
  expect(r.specifiers.sort()).toEqual(["./a", "./b", "./c", "./d", "./e", "./f", "./t"]);
  expect([r.dynamic, r.errors]).toEqual([1, false]);
  expect(parse("x.tsx", `import A from "./A"; export const V = () => <A />;`).specifiers).toEqual(["./A"]);
  expect(parse("x.js", "const = ;").errors).toBe(true);
});

it("matches fixture edges, cycles and depth exactly", () => {
  const sources: Record<string, string> = {
    "web/a.ts": `import "@/lib/b"; import "@scope/core"; import "react"; import "./gone"; import "./style.css";`,
    "web/lib/b.ts": `import "./c.js";`,
    "web/lib/c.ts": `import "./b";`,
    "pkg/src/index.ts": "",
  };
  const parsed = new Map<string, Parsed>(Object.entries(sources).map(([p, t]) => [p, parse(p, t)]));
  const configs = new Map([
    ["web/tsconfig.json", `{ // comment\n "compilerOptions": { "paths": { "@/*": ["./*"], }, }, }`],
    ["pkg/package.json", `{"name":"@scope/core","exports":{".":"./src/index.ts"}}`],
  ]);
  const r = analyse([...Object.keys(sources), "web/style.css"], parsed, configs);
  expect(r.links.map((l) => `${l.source}>${l.target}`).sort()).toEqual([
    "web/a.ts>pkg/src/index.ts", "web/a.ts>web/lib/b.ts", "web/a.ts>web/style.css",
    "web/lib/b.ts>web/lib/c.ts", "web/lib/c.ts>web/lib/b.ts",
  ]);
  expect([r.cycles, r.depth, r.external, r.unresolved]).toEqual([[["web/lib/b.ts", "web/lib/c.ts"]], 1, 1, [{ from: "web/a.ts", spec: "./gone" }]]);
});
