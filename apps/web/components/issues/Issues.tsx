"use client";
import { useMemo, useState } from "react";
import type { Deps } from "../../lib/engine/deps";
import { DEFAULTS, findings, isTest, testLinks, type Thresholds } from "../../lib/engine/findings";

export function Issues({ deps, onShow }: { deps: Deps; onShow: (paths: string[], line: number) => void }) {
  const [limit, setLimit] = useState<Thresholds>(DEFAULTS);
  const [rule, setRule] = useState("");
  const [active, setActive] = useState(-1);
  const all = useMemo(() => findings(deps, limit), [deps, limit]);
  const tests = useMemo(() => testLinks(deps), [deps]);
  const rules = [...new Set(all.map((f) => f.rule))];
  const shown = all.filter((f) => !rule || f.rule === rule);
  const sources = Object.keys(deps.metrics).filter((p) => !isTest(p));
  const total = (key: "code" | "comment" | "blank") => Object.values(deps.metrics).reduce((n, m) => n + m[key], 0).toLocaleString();

  return (
    <div className="font-mono text-[11px]">
      <p>Lines: {total("code")} code, {total("comment")} comment, {total("blank")} blank</p>
      <p>{sources.filter((p) => tests.has(p)).length} of {sources.length} source files are imported by a test</p>
      <details><summary>Thresholds</summary>
        {(Object.keys(DEFAULTS) as (keyof Thresholds)[]).map((key) => (
          <label key={key} className="flex justify-between">{key}
            <input type="number" min={1} className="w-16" value={limit[key]}
              onChange={(e) => { setLimit({ ...limit, [key]: Number(e.target.value) || DEFAULTS[key] }); setActive(-1); }} />
          </label>
        ))}
      </details>
      <select aria-label="Filter by rule" value={rule} onChange={(e) => { setRule(e.target.value); setActive(-1); }} className="my-1 w-full bg-transparent">
        <option value="">All findings ({all.length})</option>
        {rules.map((r) => <option key={r} value={r}>{r} ({all.filter((f) => f.rule === r).length})</option>)}
      </select>
      {all.length === 0 && <p>No findings with these rules and thresholds. This does not prove the code is free of problems.</p>}
      {shown.slice(0, 200).map((f, i) => (
        <article key={`${f.rule}${f.path}${f.line}${i}`} className="mb-1 border border-line p-1">
          <button className="block w-full !border-0 !bg-transparent !p-0 text-left" onClick={() => { setActive(i); onShow(f.related, f.line); }}>
            <span className="text-ink">{f.rule}</span> <em>{f.status}, {f.confidence} confidence</em>
            <span className="block break-all">{f.message}</span>
            <span className="block break-all">{f.path}:{f.line}</span>
          </button>
          {active === i && (
            <>
              <pre className="overflow-auto border-t border-line">{(deps.sources?.[f.path] ?? "").split("\n").slice(f.line - 1, f.line + 4).map((t, n) => `${f.line + n}  ${t}`).join("\n")}</pre>
              <p className="break-all">Tests importing this file: {tests.get(f.path)?.join(", ") ?? "none found"}</p>
            </>
          )}
        </article>
      ))}
      {shown.length > 200 && <p>First 200 shown.</p>}
    </div>
  );
}
