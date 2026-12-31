export interface Recent { repo: string; ref: string; sha: string }
const KEY = "axiom:recents";

export function readRecents(): Recent[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((r) => typeof r?.repo === "string" && typeof r?.sha === "string") : [];
  } catch { return []; }
}

export function saveRecents(list: Recent[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10))); } catch { /* storage unavailable */ }
}
