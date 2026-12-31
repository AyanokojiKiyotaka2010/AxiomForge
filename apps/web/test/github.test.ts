import { strToU8, zipSync } from "fflate";
import { expect, it } from "vitest";
import { fetchRepository, MAX_DOWNLOAD } from "../lib/engine/github";
import { load } from "../lib/engine/loaders";

const sha = "a".repeat(40);
const repo = { owner: "o", repo: "r" };
const fake = (...replies: Response[]) => {
  const urls: string[] = [];
  return { urls, request: (async (url: string) => { urls.push(url); return replies.shift()!; }) as unknown as typeof fetch };
};
const info = () => Response.json({ full_name: "o/r", default_branch: "main" });

it("resolves a commit and downloads only from allowed hosts", async () => {
  const f = fake(info(), Response.json({ sha }), new Response("zip"));
  const { meta } = await fetchRepository(repo, "feat/x", f.request);
  expect(meta.sha).toBe(sha);
  expect(f.urls[1]).toContain("/commits/feat%2Fx");
  expect(f.urls.every((u) => /^https:\/\/(api|codeload)\.github\.com\//.test(u))).toBe(true);
});

it.each([
  ["not found", [new Response("", { status: 404 })], /not found/],
  ["rate limit", [new Response("", { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "0" } })], /rate limit/],
  ["private", [Response.json({ private: true })], /Private/],
  ["too large", [info(), Response.json({ sha }), new Response(new Uint8Array(MAX_DOWNLOAD + 1))], /over 50 MB/],
])("explains %s", async (_, replies, message) => {
  await expect(fetchRepository(repo, undefined, fake(...replies).request)).rejects.toThrow(message);
});

it("strips the archive's top folder before exclusions", async () => {
  const file = new Blob([zipSync({ "r-abc/src/a.ts": strToU8("x"), "r-abc/node_modules/b.js": strToU8("x") }) as Uint8Array<ArrayBuffer>]);
  const p = await load({ kind: "zip", name: "o/r", file, stripRoot: true });
  expect(p.files.map((f) => f.path)).toEqual(["src/a.ts"]);
  expect(p.skipped.map((s) => s.path)).toEqual(["node_modules/b.js"]);
});
