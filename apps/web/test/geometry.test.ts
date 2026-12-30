import { expect, it } from "vitest";
import { hull, minimapScale } from "../lib/graph/geometry";
import { generateDemo } from "../lib/graph/model";

it("drops interior points from a hull", () => {
  const square = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }];
  expect(hull([...square, { x: 1, y: 1 }])).toHaveLength(4);
});

it("maps minimap coordinates both ways with y flipped", () => {
  const s = minimapScale([{ x: -100, y: -50 }, { x: 300, y: 150 }], 180, 120);
  const back = s.toGraph(s.toMini({ x: 40, y: 90 }));
  expect(back.x).toBeCloseTo(40);
  expect(back.y).toBeCloseTo(90);
  expect(s.toMini({ x: 0, y: 150 }).y).toBeLessThan(s.toMini({ x: 0, y: -50 }).y);
});

it("generates benchmark-density graphs", () => {
  const g = generateDemo(2000, 7, 3);
  expect(g.links.length).toBeGreaterThan(5800);
  expect(g.links.length).toBeLessThanOrEqual(6000);
});
