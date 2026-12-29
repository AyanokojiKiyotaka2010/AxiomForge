import { describe, expect, it } from "vitest";
import { findingSchema, parseRepositoryInput as parse } from "../src";

describe("parseRepositoryInput", () => {
  it("reads shorthand and URLs", () => {
    const expected = { owner: "facebook", repo: "react" };
    for (const input of ["facebook/react", " https://github.com/facebook/react.git ", "github.com/facebook/react/"])
      expect(parse(input)).toMatchObject(expected);
    expect(parse("https://github.com/a/b/tree/feat/x")?.branch).toBe("feat/x");
  });
  it("rejects anything else", () => {
    for (const input of ["", "react", "a/b/c", "a/..", "https://gitlab.com/a/b", "git@github.com:a/b", "https://github.com/a/b/issues"])
      expect(parse(input)).toBeNull();
  });
});

it("a finding needs evidence", () => {
  expect(findingSchema.safeParse({ id: "1", title: "t", severity: "info", status: "heuristic", evidence: [] }).success).toBe(false);
});
