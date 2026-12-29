import { defineConfig } from "vitest/config";
export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["{apps,packages}/*/test/**/*.test.{ts,tsx}"] },
});
