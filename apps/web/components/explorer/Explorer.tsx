"use client";
import { useMemo, useState } from "react";
import type { Project } from "../../lib/engine/files";
import type { RepoMeta } from "../../lib/engine/github";
import { treeRows } from "../../lib/engine/view";

const ROW = 20, SHOWN = 30;

/** Renders only the rows in view, so large projects stay responsive. */
function VirtualList({ count, row }: { count: number; row: (i: number) => React.ReactNode }) {
  const [top, setTop] = useState(0);
  const first = Math.max(0, Math.floor(top / ROW) - 5);
  return (
    <div className="h-[50vh] overflow-auto font-mono text-[11px]" onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
      <div style={{ height: count * ROW, position: "relative" }}>
        {Array.from({ length: Math.max(0, Math.min(SHOWN + 10, count - first)) }, (_, i) => (
          <div key={first + i} style={{ position: "absolute", top: (first + i) * ROW, height: ROW }} className="w-full truncate">{row(first + i)}</div>
        ))}
      </div>
    </div>
  );
}

export function FileTree({ project, onSelect }: { project: Project; onSelect: (path: string) => void }) {
  const [closed, setClosed] = useState(new Set<string>());
  const [skipped, setSkipped] = useState(false);
  const rows = useMemo(() => treeRows(project.files.map((f) => f.path), closed), [project, closed]);
  const toggle = (path: string) => setClosed((c) => { const next = new Set(c); if (!next.delete(path)) next.add(path); return next; });
  return (
    <>
      <button onClick={() => setSkipped(!skipped)}>{skipped ? "Show file tree" : `Show skipped (${project.skipped.length})`}</button>
      {skipped ? (
        <VirtualList key="skipped" count={project.skipped.length} row={(i) => {
          const s = project.skipped[i]!;
          return <span title={`${s.path}: ${s.reason}`}>{s.path} <em>({s.reason})</em></span>;
        }} />
      ) : (
        <VirtualList key="tree" count={rows.length} row={(i) => {
          const r = rows[i]!;
          return (
            <button className="!border-0 !bg-transparent !p-0" style={{ marginLeft: r.depth * 12 }}
              aria-expanded={r.dir ? !closed.has(r.path) : undefined} onClick={() => (r.dir ? toggle(r.path) : onSelect(r.path))}>
              {r.dir ? `${closed.has(r.path) ? "▸" : "▾"} ${r.name}/` : r.name}
            </button>
          );
        }} />
      )}
    </>
  );
}

const tally = <T,>(items: T[], key: (t: T) => string, amount: (t: T) => number) => {
  const out = new Map<string, number>();
  for (const item of items) out.set(key(item), (out.get(key(item)) ?? 0) + amount(item));
  return [...out].sort((a, b) => b[1] - a[1]);
};

export function Overview({ project, meta }: { project: Project; meta?: RepoMeta | null }) {
  const partial = project.skipped.some((s) => /limit|over 1 MB|could not be read/.test(s.reason));
  const lines = project.files.reduce((n, f) => n + f.lines, 0);
  const section = (title: string, rows: [string, number][]) => (
    <>
      <h3 className="mt-3 text-ink">{title}</h3>
      {rows.map(([name, n]) => <p key={name} className="flex justify-between"><span>{name}</span><span>{n.toLocaleString()}</span></p>)}
    </>
  );
  return (
    <>
      <p className="text-ink">{project.name}</p>
      {meta && <><p className="break-all font-mono text-[11px]">{meta.ref} @ {meta.sha}</p><p>{meta.description}</p><p>{meta.stars.toLocaleString()} stars</p></>}
      {partial && <p className="text-[#ffad45]">Partial result: some files exceeded limits or could not be read.</p>}
      <p>{project.files.length.toLocaleString()} files, {lines.toLocaleString()} lines, {project.skipped.length.toLocaleString()} skipped entries</p>
      {section("Lines by language", tally(project.files, (f) => f.language, (f) => f.lines))}
      {section("Skipped by reason", tally(project.skipped, (s) => s.reason, () => 1))}
    </>
  );
}
