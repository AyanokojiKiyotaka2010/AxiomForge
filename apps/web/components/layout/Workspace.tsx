"use client";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Header } from "./Header";
import { TabPanel } from "./TabPanel";
import { Selection } from "../graph/Selection";
import { useGitHub } from "../explorer/useGitHub";
import { readRecents, saveRecents, type Recent } from "../../lib/recents";
import type { RepoMeta } from "../../lib/engine/github";
import { Issues } from "../issues/Issues";
import { Symbols, SymbolSearch } from "../graph/Symbols";
import { LocalLoader } from "../explorer/LocalLoader";
import { FileTree, Overview } from "../explorer/Explorer";
import type { Project } from "../../lib/engine/files";
import { fileGraph, GRAPH_LIMIT } from "../../lib/engine/view";
import { generateDemo, type GraphData } from "../../lib/graph/model";

const GraphView = lazy(() => import("../graph/GraphView"));

const sidebarTabs = [
  { name: "Overview", empty: "No repository analysed. Health, files, functions, dependencies and lines of code appear after analysis." },
  { name: "Files", empty: "No files loaded. Open a folder or ZIP." },
  { name: "Recents", empty: "No recent sessions. Analysed repositories appear here." },
];
const inspectorTabs = [
  { name: "Issues", empty: "Load a JavaScript or TypeScript project to see findings." },
  { name: "Patterns", empty: "Pattern detection arrives in Phase 09." },
  { name: "Security", empty: "Security scanning is not available yet (Phase 09). Nothing has been checked." },
  { name: "Actions", empty: "No tasks. Background jobs arrive in Phase 14." },
];

type Drawer = "sidebar" | "inspector" | null;

export function Workspace() {
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [demo, setDemo] = useState<GraphData | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const graph = useMemo(() => (project ? fileGraph(project.files, project.deps?.links) : null), [project]);
  const [meta, setMeta] = useState<RepoMeta | null>(null);
  const [recents, setRecents] = useState<Recent[]>([]);
  useEffect(() => setRecents(readRecents()), []);
  const show = (next: Project, from: RepoMeta | null) => { setDemo(null); setSelected([]); setProject(next); setMeta(from); };
  const github = useGitHub((next, from) => {
    show(next, from);
    const list = [{ repo: from.name, ref: from.ref, sha: from.sha }, ...readRecents().filter((r) => r.sha !== from.sha || r.repo !== from.name)];
    saveRecents(list); setRecents(list.slice(0, 10));
  });
  const open = (next: Project) => { github.cancel(); show(next, null); };
  const data = graph ?? demo;
  const [line, setLine] = useState(0);
  const openAt = (path: string, at: number) => { setSelected([path]); setLine(at); };
  const showIssue = (paths: string[], at: number) => { setSelected(paths); setLine(at); };
  const deps = project?.deps;
  const panel = useMemo(() => inspectorTabs.map((t) => (t.name === "Issues" && deps
    ? { ...t, content: <Issues key={meta?.sha ?? project.name} deps={deps} onShow={showIssue} /> } : t)), [deps, meta, project]);
  const picked = project?.files.find((f) => f.path === selected[0]);
  const history = recents.length > 0 ? (
    <>
      {recents.map((r) => (
        <button key={r.repo + r.sha} className="mb-1 block w-full truncate text-left" onClick={() => github.analyze(r.repo, r.sha)}>
          {r.repo} · {r.ref} · {r.sha.slice(0, 7)}
        </button>
      ))}
      <button onClick={() => { saveRecents([]); setRecents([]); }}>Clear history</button>
    </>
  ) : undefined;
  const tabs = sidebarTabs.map((t) =>
    t.name === "Recents" ? { ...t, content: history }
    : !project ? t
    : t.name === "Overview" ? { ...t, content: <Overview project={project} meta={meta} /> }
    : t.name === "Files" ? { ...t, content: <>{project.deps && <SymbolSearch deps={project.deps} onOpen={openAt} />}<FileTree key={meta?.sha ?? project.name} project={project} onSelect={(p) => openAt(p, 0)} /></> } : t);
  useEffect(() => {
    // ?bench=N loads a seeded synthetic graph for performance runs.
    const size = Number(new URLSearchParams(window.location.search).get("bench"));
    if (size > 0 && size <= 10_000) setDemo(generateDemo(size, 7, 3));
  }, []);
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
      <Header local={<LocalLoader onLoad={open} />} github={github} />
      <div className="relative grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[17%_59%_24%]">
        <aside aria-label="Repository" className={side("sidebar", "left-0 border-r border-line")}>
          <button className="m-2 xl:hidden" onClick={() => setDrawer(null)}>Close</button>
          <TabPanel label="Repository" tabs={tabs} />
        </aside>
        <main aria-label="Architecture graph" className="relative flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2">
            {toggle("sidebar", "Repository")}
            <div className="mx-auto flex gap-1" role="group" aria-label="Graph mode">
              {["Folder", "Layer", "Churn", "Blast", "Code"].map((m) => (
                <button key={m} disabled={!(data && m === "Folder")} aria-pressed={!!data && m === "Folder"}>{m}</button>
              ))}
            </div>
            {toggle("inspector", "Inspector")}
          </div>
          {data && data.nodes.length > 0 ? (
            <Suspense fallback={<p role="status" className="flex-1 p-6 text-muted">Loading graph…</p>}>
              <button className="mx-2 mb-2 self-start" onClick={() => { setDemo(null); setProject(null); setSelected([]); }}>{project ? "Close project" : "Exit demo"}</button>
              <GraphView data={data} selected={selected} onSelect={setSelected}
                notice={project ? `${project.name}: ${project.deps ? "imports analysed for JS/TS only" : project.depsError ? "dependency analysis failed" : "no JS/TS files, dependencies not analysed"}${project.files.length > GRAPH_LIMIT ? `; first ${GRAPH_LIMIT} files drawn` : ""}` : undefined} />
            </Suspense>
          ) : (
            <>
              <div className="grid flex-1 place-items-center p-6 text-center text-muted">
                <div>
                  <p className="mb-3">{project ? "No readable files. See the skipped list in the Files tab." : "No repository loaded."}</p>
                  <button onClick={() => setDemo(generateDemo())}>Load demo data</button>
                </div>
              </div>
              <p className="p-3 font-mono text-[11px] text-muted">0 files, 0 links</p>
            </>
          )}
        </main>
        <aside aria-label="Inspector" className={side("inspector", "right-0 border-l border-line")}>
          <button className="m-2 xl:hidden" onClick={() => setDrawer(null)}>Close</button>
          {picked && <div className="border-b border-line p-4 font-mono text-[11px]"><p className="break-all text-ink">{picked.path}</p><p>{picked.language}, {picked.lines} lines, {picked.bytes} bytes</p></div>}
          {picked && project?.deps && <Symbols deps={project.deps} path={picked.path} line={line} onOpen={openAt} />}
          {data && (!project || project.deps) && selected.length > 0 && <Selection demo={!project} data={data} selected={selected} onSelect={setSelected} />}
          <TabPanel label="Inspector" tabs={panel} />
        </aside>
      </div>
    </div>
  );
}
