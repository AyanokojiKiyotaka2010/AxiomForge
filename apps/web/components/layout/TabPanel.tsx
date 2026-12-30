"use client";
import { useState } from "react";

export interface Tab { name: string; empty: string; content?: React.ReactNode }

export function TabPanel({ label, tabs }: { label: string; tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  return (
    <>
      <div role="tablist" aria-label={label} className="flex border-b border-line">
        {tabs.map((tab, i) => (
          <button key={tab.name} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
            className={`flex-1 !px-1 !rounded-none !border-0 !border-b-2 !bg-transparent ${i === active ? "!border-accent text-ink" : "!border-transparent text-muted"}`}>
            {tab.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="p-4 text-muted">{tabs[active]?.content ?? tabs[active]?.empty}</div>
    </>
  );
}
