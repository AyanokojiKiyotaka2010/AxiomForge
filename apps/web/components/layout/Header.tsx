"use client";
import { useState } from "react";
import { parseRepositoryInput } from "@axiom/contracts";

const later = (label: string, phase: string) => (
  <button key={label} disabled title={`Arrives in Phase ${phase}`}>{label}</button>
);

export function Header({ local }: { local?: React.ReactNode }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const check = () => {
    const ref = parseRepositoryInput(value);
    setMessage(ref
      ? `Recognised ${ref.owner}/${ref.repo}${ref.branch ? ` on ${ref.branch}` : ""}. Loading arrives in Phase 04.`
      : "Enter owner/repository or a github.com address.");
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
          {later("Analyze", "04")}
          <button onClick={() => { setValue(""); setMessage(""); }} disabled={!value}>Reset</button>
        </div>
        <p role="status" className="h-4 text-[11px] text-muted">{message || "Press Enter to check an address."}</p>
      </div>
      <nav aria-label="Tools" className="flex flex-wrap gap-2">
        {local ?? later("Open local", "03")}{later("Export", "10")}{later("Pull requests", "20")}{later("Settings", "24")}
      </nav>
    </header>
  );
}
