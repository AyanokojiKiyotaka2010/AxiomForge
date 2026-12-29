import { expect, it } from "vitest";
import { generateDemo, type GraphData } from "../lib/graph/model";
import { highlighted, neighbours, search, toggleSelection, visibleNodes } from "../lib/graph/queries";

const node = (id: string, folder: string) => ({ id, label: id, folder, size: 1, x: 0, y: 0 });
const data: GraphData = {
  nodes: [node("a", "x"), node("b", "x"), node("c", "y"), node("d", "y")],
  links: [{ source: "a", target: "b" }, { source: "c", target: "a" }],
};

it("answers neighbour and highlight queries by direction", () => {
  expect(neighbours(data, "a")).toEqual({ incoming: ["c"], outgoing: ["b"] });
  expect([...highlighted(data, ["a"], "incoming")].sort()).toEqual(["a", "c"]);
  expect([...highlighted(data, ["a"], "outgoing")].sort()).toEqual(["a", "b"]);
});

it("filters visibility", () => {
  const none = { isolate: false, hideDisconnected: false };
  expect(visibleNodes(data, [], none).size).toBe(4);
  expect([...visibleNodes(data, ["a"], { ...none, isolate: true })]).toEqual(["a", "b"]);
  expect(visibleNodes(data, [], { ...none, hideDisconnected: true }).has("d")).toBe(false);
});

it("selects and searches", () => {
  expect(toggleSelection(["a"], "b", false)).toEqual(["b"]);
  expect(toggleSelection(["a"], "b", true)).toEqual(["a", "b"]);
  expect(toggleSelection(["a", "b"], "a", true)).toEqual(["b"]);
  expect(search(data, " C ")[0]?.id).toBe("c");
  expect(search(data, "")).toEqual([]);
});

it("generates a reproducible, well-formed demo graph", () => {
  const graph = generateDemo();
  expect(generateDemo()).toEqual(graph);
  const ids = new Set(graph.nodes.map((n) => n.id));
  expect(ids.size).toBe(110);
  expect(graph.links.every((l) => ids.has(l.source) && ids.has(l.target) && l.source !== l.target)).toBe(true);
});
