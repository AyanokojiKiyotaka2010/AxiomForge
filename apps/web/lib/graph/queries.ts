import type { GraphData } from "./model";

export type Direction = "both" | "incoming" | "outgoing";
export interface Filters { isolate: boolean; hideDisconnected: boolean }

/** A link source -> target means "source imports target". */
export function neighbours(data: GraphData, id: string) {
  return {
    incoming: data.links.filter((l) => l.target === id).map((l) => l.source),
    outgoing: data.links.filter((l) => l.source === id).map((l) => l.target),
  };
}

export function highlighted(data: GraphData, ids: string[], direction: Direction): Set<string> {
  const chosen = new Set(ids);
  const result = new Set(ids);
  for (const l of data.links) {
    if (direction !== "incoming" && chosen.has(l.source)) result.add(l.target);
    if (direction !== "outgoing" && chosen.has(l.target)) result.add(l.source);
  }
  return result;
}

/** Isolate keeps the folders (modules) that contain a selected file. */
export function visibleNodes(data: GraphData, selected: string[], filters: Filters): Set<string> {
  const folders = new Set(data.nodes.filter((n) => selected.includes(n.id)).map((n) => n.folder));
  let nodes = data.nodes;
  if (filters.isolate && folders.size > 0) nodes = nodes.filter((n) => folders.has(n.folder));
  if (filters.hideDisconnected) {
    const connected = new Set(data.links.flatMap((l) => [l.source, l.target]));
    nodes = nodes.filter((n) => connected.has(n.id));
  }
  return new Set(nodes.map((n) => n.id));
}

export function toggleSelection(selected: string[], id: string, multi: boolean): string[] {
  if (!multi) return [id];
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
}

export function search(data: GraphData, text: string, limit = 8) {
  const needle = text.trim().toLowerCase();
  return needle ? data.nodes.filter((n) => n.id.toLowerCase().includes(needle)).slice(0, limit) : [];
}
