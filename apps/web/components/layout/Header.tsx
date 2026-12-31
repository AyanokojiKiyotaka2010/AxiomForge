"use client";
import { useState } from "react";
import { parseRepositoryInput } from "@axiom/contracts";

const later = (label: string, phase: string) => (
  <button key={label} disabled title={`Arrives in Phase ${phase}`}>{label}</button>
);

interface GitHub { busy: boolean; status: string; analyze: (repo: string, ref: string) => void; cancel: () => void; retry: (() => void) | null }

export function Header({ local, github }: { local?: React.ReactNode; github: GitHub }) {
  const [ref, setRef] = useState("");
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const check = () => {
    if (!value.trim() || github.busy) return;
    if (!parseRepositoryInput(value)) return setMessage("Enter owner/repository or a github.com address.");
    setMessage("");
    github.analyze(value.trim(), ref.trim());
  };
  return (
    <header className="flex min-h-[90px] flex-wrap items-center gap-3 border-b border-line bg-panel px-4 py-2">
      <div className="mr-2">
        <h1 className="font-semibold text-accent">Axiom Forge</h1>
        <p className="text-[11px] text-muted">No analysis yet</p>
      </div>
      <div className="min-w-[240px] flex-1">
        <div className="flex gap-2">
          <input aria-label="Repository" className="min-w-0 flex-1 font-mono" placeholder="owner/repository"
            value={value} onChange={(e) => { setValue(e.target.value); setMessage(""); }}
            onKeyDown={(e) => e.key === "Enter" && check()} />
          <input aria-label="Branch, tag or commit" className="w-40 font-mono" placeholder="branch or SHA" value={ref}
            onChange={(e) => setRef(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} />
          <button onClick={check} disabled={!value || github.busy}>Analyze</button>
          {github.busy && <button onClick={github.cancel}>Cancel</button>}
          {github.retry && <button onClick={github.retry}>Retry</button>}
          <button onClick={() => { setValue(""); setRef(""); setMessage(""); github.cancel(); }} disabled={!value}>Reset</button>
        </div>
        <p role="status" className="min-h-4 text-[11px] text-muted">{message || github.status || "Press Enter to analyse a public repository."}</p>
      </div>
      <nav aria-label="Tools" className="flex flex-wrap gap-2">
        {local ?? later("Open local", "03")}{later("Export", "10")}{later("Pull requests", "20")}{later("Settings", "24")}
      </nav>
    </header>
  );
}
