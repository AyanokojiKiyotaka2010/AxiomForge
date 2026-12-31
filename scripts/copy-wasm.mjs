import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(new URL("../apps/web/package.json", import.meta.url));
const out = new URL("../apps/web/public/wasm/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const file of ["web-tree-sitter/tree-sitter.wasm", "tree-sitter-javascript/tree-sitter-javascript.wasm",
  "tree-sitter-typescript/tree-sitter-typescript.wasm", "tree-sitter-typescript/tree-sitter-tsx.wasm"])
  copyFileSync(require.resolve(file), new URL(file.split("/")[1], out));
