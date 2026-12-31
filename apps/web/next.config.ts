import type { NextConfig } from "next";
const config: NextConfig = {
  // web-tree-sitter imports Node modules on a path the browser never takes.
  turbopack: { resolveAlias: { "fs/promises": { browser: "./lib/engine/empty.ts" }, module: { browser: "./lib/engine/empty.ts" } } },
 transpilePackages: ["@axiom/contracts"] };
export default config;
