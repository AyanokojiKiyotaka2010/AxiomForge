import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import type { GraphData } from "../../lib/graph/model";

self.onmessage = ({ data }: MessageEvent<GraphData>) => {
  const nodes = data.nodes.map((n) => ({ ...n }));
  const centre = new Map<string, { x: number; y: number; n: number }>();
  for (const n of nodes) {
    const c = centre.get(n.folder) ?? { x: 0, y: 0, n: 0 };
    centre.set(n.folder, { x: c.x + n.x, y: c.y + n.y, n: c.n + 1 });
  }
  const at = (folder: string, axis: "x" | "y") => centre.get(folder)![axis] / centre.get(folder)!.n;
  forceSimulation(nodes)
    .force("link", forceLink<(typeof nodes)[number], { source: string; target: string }>(data.links.map((l) => ({ ...l })))
      .id((n) => n.id).strength(0.01))
    .force("charge", forceManyBody().strength(-60))
    .force("collide", forceCollide<(typeof nodes)[number]>((n) => n.size * 2.5))
    .force("x", forceX<(typeof nodes)[number]>((n) => at(n.folder, "x")).strength(0.2))
    .force("y", forceY<(typeof nodes)[number]>((n) => at(n.folder, "y")).strength(0.2))
    .stop()
    .tick(200);
  self.postMessage(nodes.map(({ id, x, y }) => ({ id, x, y })));
};
