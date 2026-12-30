import { strToU8, zipSync } from "fflate";
import { expect, it } from "vitest";
import { load, type DirHandle } from "../lib/engine/loaders";
import { treeRows } from "../lib/engine/view";

const zip = (files: Record<string, string>) =>
  new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>]);

it("counts a ZIP and gives every skipped entry a reason", async () => {
  const p = await load({ kind: "zip", name: "x.zip", file: zip({
    "src/a.ts": "one\ntwo\n", "b.py": "x", "node_modules/m/i.js": "x", ".env": "K=1", "../evil.ts": "x",
    "/abs.ts": "x", "logo.png": "x", "blob.dat": "a\0b", "big.txt": "a".repeat(1_000_001),
  }) });
  expect(p.files.map((f) => [f.path, f.lines, f.language])).toEqual([["b.py", 1, "Python"], ["src/a.ts", 2, "TypeScript"]]);
  expect(Object.fromEntries(p.skipped.map((s) => [s.path, s.reason]))).toEqual({
    "node_modules/m/i.js": "dependency or build folder", ".env": "possible secret, not read", "../evil.ts": "unsafe path",
    "/abs.ts": "unsafe path", "logo.png": "binary file type", "blob.dat": "binary content", "big.txt": "over 1 MB",
  });
});

it("rejects a damaged ZIP", async () => {
  await expect(load({ kind: "zip", name: "bad.zip", file: new Blob(["not a zip"]) })).rejects.toThrow();
});

it("walks a folder without opening excluded folders", async () => {
  const dir = (name: string, ...items: unknown[]) => ({ name, kind: "directory", async *values() { yield* items; } }) as DirHandle;
  const file = { name: "a.ts", kind: "file" as const, getFile: async () => new Blob(["x\n"]) };
  const trap = { name: "node_modules", kind: "directory" as const, values: () => { throw new Error("opened"); } };
  const p = await load({ kind: "handle", handle: dir("proj", dir("src", file), trap) });
  expect(p.files.map((f) => f.path)).toEqual(["src/a.ts"]);
  expect(p.skipped).toHaveLength(1);
});

it("builds a tree with folders first and collapsing", () => {
  expect(treeRows(["z.ts", "a/b.ts"], new Set()).map((r) => r.path)).toEqual(["a", "a/b.ts", "z.ts"]);
  expect(treeRows(["z.ts", "a/b.ts"], new Set(["a"])).map((r) => r.path)).toEqual(["a", "z.ts"]);
});
