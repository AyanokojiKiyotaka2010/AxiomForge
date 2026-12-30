import type Sigma from "sigma";
import { hull, minimapScale, type Point } from "../../lib/graph/geometry";

export const MINI = { width: 180, height: 120 };

/** Folder hulls and the minimap. Geometry is cached and rebuilt only after invalidate(). */
export function attachOverlay(renderer: Sigma, mini: HTMLCanvasElement, folders: Map<string, string>) {
  const layer = renderer.createCanvas("hulls", { beforeLayer: "edges" });
  const context = layer.getContext("2d")!;
  const base = document.createElement("canvas");
  base.width = MINI.width; base.height = MINI.height;
  const graph = renderer.getGraph();
  let dirty = true;
  let shapes: { folder: string; color: string; points: Point[] }[] = [];
  let scale = minimapScale([], MINI.width, MINI.height);

  const rebuild = () => {
    const groups = new Map<string, { color: string; points: Point[] }>();
    const all: Point[] = [];
    const dots: { p: Point; color: string; chosen: boolean }[] = [];
    graph.forEachNode((id, a) => {
      const data = renderer.getNodeDisplayData(id);
      if (data?.hidden) return;
      const p = { x: a.x as number, y: a.y as number };
      const folder = folders.get(id)!;
      const group = groups.get(folder) ?? { color: a.color as string, points: [] };
      group.points.push(p); groups.set(folder, group); all.push(p);
      dots.push({ p, color: data?.color ?? (a.color as string), chosen: !!data?.zIndex });
    });
    shapes = [...groups].map(([folder, g]) => ({ folder, color: g.color, points: hull(g.points) }));
    scale = minimapScale(all, MINI.width, MINI.height);
    const c = base.getContext("2d")!;
    c.clearRect(0, 0, MINI.width, MINI.height);
    for (const d of dots.sort((a, b) => Number(a.chosen) - Number(b.chosen))) {
      const m = scale.toMini(d.p), r = d.chosen ? 5 : 2;
      c.fillStyle = d.chosen ? "#ffffff" : d.color;
      c.fillRect(m.x - r / 2, m.y - r / 2, r, r);
    }
    dirty = false;
  };

  const draw = () => {
    if (dirty) rebuild();
    const { width, height } = renderer.getDimensions();
    const dpr = window.devicePixelRatio || 1;
    if (layer.width !== Math.round(width * dpr) || layer.height !== Math.round(height * dpr)) {
      layer.width = Math.round(width * dpr); layer.height = Math.round(height * dpr);
      layer.style.width = `${width}px`; layer.style.height = `${height}px`;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineJoin = "round";
    context.font = "11px monospace";
    for (const s of shapes) {
      const points = s.points.map((p) => renderer.graphToViewport(p));
      context.beginPath();
      points.forEach((p, i) => (i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y)));
      context.closePath();
      context.strokeStyle = context.fillStyle = s.color;
      context.globalAlpha = 0.08; context.lineWidth = 28; context.stroke(); context.fill();
      context.globalAlpha = 0.7;
      const top = points.reduce((a, b) => (b.y < a.y ? b : a));
      context.fillText(s.folder, top.x, top.y - 18);
      context.globalAlpha = 1;
    }
    const c = mini.getContext("2d")!;
    c.clearRect(0, 0, MINI.width, MINI.height);
    c.drawImage(base, 0, 0);
    const a = scale.toMini(renderer.viewportToGraph({ x: 0, y: 0 }));
    const b = scale.toMini(renderer.viewportToGraph({ x: width, y: height }));
    c.strokeStyle = "#00e5a0";
    c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  };
  const invalidate = () => { dirty = true; renderer.scheduleRender(); };
  graph.on("nodeAttributesUpdated", () => { dirty = true; });
  renderer.on("afterRender", draw);

  const move = (e: PointerEvent) => {
    const box = mini.getBoundingClientRect();
    const target = scale.toGraph({ x: e.clientX - box.left, y: e.clientY - box.top });
    renderer.getCamera().setState(renderer.viewportToFramedGraph(renderer.graphToViewport(target)));
  };
  mini.onpointerdown = (e) => { mini.setPointerCapture(e.pointerId); move(e); };
  mini.onpointermove = (e) => { if (mini.hasPointerCapture(e.pointerId)) move(e); };
  return { invalidate };
}
