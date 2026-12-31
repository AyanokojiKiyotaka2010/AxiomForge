import type { GraphData, GraphLink } from "../graph/model";
import type { SourceFile } from "./files";

export interface Row { path: string; name: string; depth: number; dir: boolean }

/** Visible tree rows, folders first. */
export function treeRows(paths: string[], closed: Set<string>): Row[] {
  interface Node { dirs: Map<string, Node>; files: string[] }
  const root: Node = { dirs: new Map(), files: [] };
  for (const path of paths) {
    const parts = path.split("/");
    let node = root;
    for (const part of parts.slice(0, -1)) {
      let next = node.dirs.get(part);
      if (!next) node.dirs.set(part, (next = { dirs: new Map(), files: [] }));
      node = next;
    }
    node.files.push(parts[parts.length - 1]!);
  }
  const rows: Row[] = [];
  const walk = (node: Node, prefix: string, depth: number) => {
    for (const [name, child] of [...node.dirs].sort((a, b) => a[0].localeCompare(b[0]))) {
      const path = prefix + name;
      rows.push({ path, name, depth, dir: true });
      if (!closed.has(path)) walk(child, `${path}/`, depth + 1);
    }
    for (const name of [...node.files].sort()) rows.push({ path: prefix + name, name, depth, dir: false });
  };
  walk(root, "", 0);
  return rows;
}

export const GRAPH_LIMIT = 5000;

/** Files clustered by folder. A file grows with the number of files that import it. */
export function fileGraph(files: SourceFile[], links: GraphLink[] = []): GraphData {
  const fanIn = new Map<string, number>();
  for (const l of links) fanIn.set(l.target, (fanIn.get(l.target) ?? 0) + 1);
  const folderOf = (path: string) => path.split("/").slice(0, -1).slice(0, 2).join("/") || ".";
  const shown = files.slice(0, GRAPH_LIMIT);
  const folders = [...new Set(shown.map((f) => folderOf(f.path)))];
  const radius = Math.max(500, Math.sqrt(shown.length) * 30);
  return {
    links: ((ids) => links.filter((l) => ids.has(l.source) && ids.has(l.target)))(new Set(shown.map((f) => f.path))),
    nodes: shown.map((f, i) => {
      const folder = folderOf(f.path), angle = (folders.indexOf(folder) / folders.length) * Math.PI * 2;
      return { id: f.path, label: f.path.slice(f.path.lastIndexOf("/") + 1), folder, size: Math.min(14, 4 + (fanIn.get(f.path) ?? 0)),
        x: Math.cos(angle) * radius + ((i * 37) % 80), y: Math.sin(angle) * radius + ((i * 53) % 80) };
    }),
  };
}
