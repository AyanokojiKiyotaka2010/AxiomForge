"use client";
import { useEffect, useState } from "react";
import { Header } from "./Header";
import { TabPanel } from "./TabPanel";

const sidebarTabs = [
  { name: "Overview", empty: "No repository analysed. Health, files, functions, dependencies and lines of code appear after analysis." },
  { name: "Files", empty: "No files loaded. Local folders arrive in Phase 03." },
  { name: "Recents", empty: "No recent sessions. History arrives in Phase 04." },
];
const inspectorTabs = [
  { name: "Issues", empty: "No findings. Code analysis arrives in Phase 06." },
  { name: "Patterns", empty: "Pattern detection arrives in Phase 09." },
  { name: "Security", empty: "Security scanning is not available yet (Phase 09). Nothing has been checked." },
  { name: "Actions", empty: "No tasks. Background jobs arrive in Phase 14." },
];

type Drawer = "sidebar" | "inspector" | null;

export function Workspace() {
  const [drawer, setDrawer] = useState<Drawer>(null);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const side = (id: Exclude<Drawer, null>, position: string) =>
    `${drawer === id ? "block" : "hidden"} absolute inset-y-0 z-10 w-80 max-w-full overflow-auto bg-panel ${position} xl:static xl:block xl:w-auto`;
  const toggle = (id: Exclude<Drawer, null>, text: string) => (
    <button className="xl:hidden" aria-expanded={drawer === id} onClick={() => setDrawer(drawer === id ? null : id)}>{text}</button>
  );
  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <div className="relative grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[17%_59%_24%]">
        <aside aria-label="Repository" className={side("sidebar", "left-0 border-r border-line")}>
          <button className="m-2 xl:hidden" onClick={() => setDrawer(null)}>Close</button>
          <TabPanel label="Repository" tabs={sidebarTabs} />
        </aside>
        <main aria-label="Architecture graph" className="relative flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2">
            {toggle("sidebar", "Repository")}
            <div className="mx-auto flex gap-1" role="group" aria-label="Graph mode">
              {["Folder", "Layer", "Churn", "Blast", "Code"].map((m) => <button key={m} disabled>{m}</button>)}
            </div>
            {toggle("inspector", "Inspector")}
          </div>
          <div className="grid flex-1 place-items-center p-6 text-center text-muted">
            <p>The architecture graph arrives in Phase 02A.</p>
          </div>
          <div className="absolute bottom-3 right-3 grid h-28 w-44 place-items-center border border-dashed border-line bg-panel text-[11px] text-muted">
            Minimap (Phase 02B)
          </div>
          <p className="p-3 font-mono text-[11px] text-muted">0 files, 0 links</p>
        </main>
        <aside aria-label="Inspector" className={side("inspector", "right-0 border-l border-line")}>
          <button className="m-2 xl:hidden" onClick={() => setDrawer(null)}>Close</button>
          <TabPanel label="Inspector" tabs={inspectorTabs} />
        </aside>
      </div>
    </div>
  );
}
