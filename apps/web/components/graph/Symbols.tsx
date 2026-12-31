"use client";
import { useState } from "react";
import type { Deps, Target } from "../../lib/engine/deps";
import { callers, type Ref } from "../../lib/engine/resolve-calls";

export type Open = (path: string, line: number) => void;

export function SymbolSearch({ deps, onOpen }: { deps: Deps; onOpen: Open }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const hits = q ? Object.entries(deps.symbols).flatMap(([path, list]) =>
    list.filter((s) => s.name.toLowerCase().includes(q)).map((s) => ({ path, ...s }))) : [];
  return (
    <div className="mb-2">
      <input aria-label="Search symbols" placeholder="Search symbols" className="w-full font-mono" value={query} onChange={(e) => setQuery(e.target.value)} />
      {hits.slice(0, 50).map((h, i) => (
        <button key={i} className="block w-full truncate !border-0 !bg-transparent !p-0 text-left font-mono text-[11px]" title={h.path} onClick={() => onOpen(h.path, h.line)}>
          {h.name} <em>{h.kind}, {h.path}:{h.line}</em>
        </button>
      ))}
      {q && <p>{hits.length} found{hits.length > 50 ? ", first 50 shown" : ""}</p>}
    </div>
  );
}

/** Symbols of one file. Choosing one shows its source lines. */
export function Symbols({ deps, path, line, onOpen }: { deps: Deps; path: string; line: number; onOpen: Open }) {
  const list = deps.symbols[path];
  if (!list) return <p className="border-b border-line p-4">Symbols are not extracted for this file type.</p>;
  const shown = list.find((s) => s.line === line);
  const links = (label: string, items: Target[]) => items.map((t, i) => t.path
    ? <button key={label + i} className="mr-1 !p-0 !px-1" onClick={() => onOpen(t.path!, t.line)}>{label} {t.name}</button>
    : <span key={label + i} className="mr-1">{label} {t.name} (not found here)</span>);
  const jump = (ref: Ref, label: string, key: number) => {
    const s = deps.symbols[ref.path]?.[ref.index];
    return <button key={key} className="block w-full truncate !border-0 !bg-transparent !p-0 text-left" title={ref.path}
      onClick={() => onOpen(ref.path, s?.line ?? 0)}>{s?.name ?? "(module level)"} <em>{label}</em></button>;
  };
  const index = shown ? list.indexOf(shown) : -1;
  const up = shown ? callers(deps.calls, { path, index }) : [];
  const down = deps.calls.filter((c) => c.from.path === path && c.from.index === index && index >= 0);
  return (
    <div className="border-b border-line p-4 font-mono text-[11px]">
      <p className="text-ink">{list.length} symbols</p>
      <div className="max-h-60 overflow-auto">
        {list.map((s, i) => (
          <div key={i} style={{ marginLeft: s.depth * 12 }}>
            <button className={`!border-0 !bg-transparent !p-0 ${s.line === line ? "!text-accent" : ""}`} onClick={() => onOpen(path, s.line)}>
              {s.name} <em>{s.kind} {s.line}–{s.end}{s.exported ? ", exported" : ""}</em>
            </button>
            {deps.heritage.filter((h) => h.path === path && h.line === s.line).map((h, n) => <p key={n}>{links(h.type, [h.target])}</p>)}
            {links("← used by", deps.heritage.filter((h) => h.target.path === path && h.target.line === s.line).map((h) => ({ path: h.path, line: h.line, name: `${h.name} (${h.type})` })))}
          </div>
        ))}
      </div>
      {shown && (
        <div className="mt-2 max-h-48 overflow-auto">
          <p className="text-ink">Called by ({up.filter((c) => c.direct).length} direct, {up.filter((c) => !c.direct).length} indirect)</p>
          {up.slice(0, 50).map((c, i) => jump(c.ref, `${c.direct ? "direct" : "indirect"}, ${c.sure ? "resolved" : "probable"}, ${c.ref.path}`, i))}
          <p className="text-ink">Calls ({down.length} in this function)</p>
          {down.slice(0, 50).map((c, i) => c.to ? jump(c.to, `line ${c.line}, ${c.status}`, i) : <p key={i}>{c.text} <em>line {c.line}, unresolved</em></p>)}
        </div>
      )}
      {shown && (
        <pre className="mt-2 max-h-72 overflow-auto border border-line p-1">
          {(deps.sources?.[path] ?? "").split("\n").slice(shown.line - 1, shown.end).map((text, i) => `${shown.line + i}  ${text}`).join("\n")}
        </pre>
      )}
    </div>
  );
}
