export interface Point { x: number; y: number }

/** Convex hull (monotone chain), counter-clockwise. */
export function hull(points: Point[]): Point[] {
  if (points.length < 3) return [...points];
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Maps graph coordinates (y up) into a minimap box (y down), and back. */
export function minimapScale(points: Point[], width: number, height: number, pad = 6) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  if (!points.length) minX = maxX = minY = maxY = 0;
  const k = Math.min((width - 2 * pad) / (maxX - minX || 1), (height - 2 * pad) / (maxY - minY || 1));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  return {
    toMini: (p: Point) => ({ x: width / 2 + (p.x - cx) * k, y: height / 2 - (p.y - cy) * k }),
    toGraph: (p: Point) => ({ x: cx + (p.x - width / 2) / k, y: cy - (p.y - height / 2) / k }),
  };
}
