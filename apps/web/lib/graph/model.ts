export interface GraphNode { id: string; label: string; folder: string; size: number; x: number; y: number }
export interface GraphLink { source: string; target: string }
export interface GraphData { nodes: GraphNode[]; links: GraphLink[] }

const FOLDERS = ["app", "components", "components/forms", "api", "services", "domain", "db", "utils", "config", "tests", "scripts", "docs"];
export const PALETTE = ["#00e5a0", "#29c8e8", "#ffad45", "#ff626d", "#55a9f2", "#b48cff", "#f27bc0", "#d7e05a", "#5fd4c4", "#ff8a5c", "#8fa3ff", "#9fd36a"];
export const folderColor = (folder: string) => PALETTE[(FOLDERS.includes(folder) ? FOLDERS.indexOf(folder) : [...folder].reduce((n, c) => n + c.charCodeAt(0), 0)) % PALETTE.length]!;

/** Small seeded PRNG (mulberry32) so demo and benchmark graphs are reproducible. */
function random(seed: number) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Synthetic data. It describes no real repository. */
export function generateDemo(count = 110, seed = 7, perNode?: number): GraphData {
  const next = random(seed);
  const pick = (n: number) => Math.floor(next() * n);
  const nodes: GraphNode[] = Array.from({ length: count }, (_, i) => {
    const group = i % FOLDERS.length;
    const folder = FOLDERS[group]!;
    const angle = (group / FOLDERS.length) * Math.PI * 2;
    const label = `${folder.split("/").pop()}-${Math.floor(i / FOLDERS.length) + 1}.ts`;
    return { id: `${folder}/${label}`, label, folder, size: 4,
      x: Math.cos(angle) * 500 + next() * 80, y: Math.sin(angle) * 500 + next() * 80 };
  });
  const seen = new Set<string>();
  const links: GraphLink[] = [];
  // The last three files stay unconnected so "Hide disconnected" has an effect.
  const linked = Math.max(0, count - 3);
  for (let i = 0; i < linked; i++) {
    for (let k = 0, made = 0, edges = perNode ?? 1 + pick(3); made < edges && k < (perNode ? edges * 4 : edges); k++) {
      const local = next() < 0.6;
      const j = local ? (i + FOLDERS.length * (1 + pick(5))) % linked : pick(linked);
      const key = `${i}>${j}`;
      if (i === j || seen.has(key)) continue;
      seen.add(key);
      made++;
      links.push({ source: nodes[i]!.id, target: nodes[j]!.id });
    }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const link of links) {
    const target = byId.get(link.target)!;
    target.size = Math.min(14, target.size + 1);
  }
  return { nodes, links };
}
