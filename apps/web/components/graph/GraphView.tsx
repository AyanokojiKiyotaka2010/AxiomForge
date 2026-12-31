"use client";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import Graph from "graphology";
import Sigma from "sigma";
import { attachOverlay, MINI } from "./overlay";
import { folderColor, type GraphData } from "../../lib/graph/model";
import { highlighted, search, toggleSelection, visibleNodes, type Direction } from "../../lib/graph/queries";

interface Props { data: GraphData; selected: string[]; onSelect: (ids: string[]) => void; notice?: string }

export default function GraphView({ data, selected, onSelect, notice = "DEMO DATA: synthetic files, not a real repository" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const sigma = useRef<Sigma | null>(null);
  // The most connected files keep their label; others appear as you zoom in.
  const hubs = useMemo(() => new Set(data.nodes.filter((n) => n.size > 4).sort((a, b) => b.size - a.size).slice(0, 12).map((n) => n.id)), [data]);
  const searchBox = useRef<HTMLInputElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<{ invalidate: () => void } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction>("both");
  const [isolate, setIsolate] = useState(false);
  const [hideDisconnected, setHide] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Laying out…");
  const selection = useRef(selected);
  selection.current = selected;

  const runLayout = useCallback(() => {
    const worker = new Worker(new URL("./layout.worker.ts", import.meta.url));
    setStatus("Laying out…");
    worker.onmessage = ({ data: positions }: MessageEvent<{ id: string; x: number; y: number }[]>) => {
      const graph = sigma.current?.getGraph();
      // One bulk update: per-node updates make Sigma react thousands of times.
      const byId = new Map(positions.map((p) => [p.id, p]));
      graph?.updateEachNodeAttributes((id, attrs) => ({ ...attrs, x: byId.get(id)!.x, y: byId.get(id)!.y }));
      sigma.current?.getCamera().animatedReset();
      sigma.current?.once("afterRender", () => performance.mark("graph:settled"));
      overlay.current?.invalidate();
      setStatus("");
      worker.terminate();
    };
    worker.onerror = () => { setStatus("Layout failed. Showing starting positions."); worker.terminate(); };
    worker.postMessage(data);
    return worker;
  }, [data]);

  useEffect(() => {
    performance.clearMarks();
    performance.mark("graph:start");
    const graph = new Graph({ type: "directed" });
    for (const n of data.nodes) graph.addNode(n.id, { x: n.x, y: n.y, size: n.size, label: n.label, color: folderColor(n.folder) });
    for (const l of data.links) graph.addDirectedEdge(l.source, l.target, { color: "#242b30", size: 0.6 });
    let renderer: Sigma;
    try {
      renderer = new Sigma(graph, box.current!, {
        labelColor: { color: "#e5e9ed" }, labelSize: 11, labelRenderedSizeThreshold: 9,
        defaultDrawNodeHover: () => {},
      });
    } catch {
      setStatus("The graph needs WebGL, which this browser did not provide.");
      return;
    }
    sigma.current = renderer;
    overlay.current = attachOverlay(renderer, mini.current!, new Map(data.nodes.map((n) => [n.id, n.folder])));
    renderer.once("afterRender", () => performance.mark("graph:rendered"));
    renderer.scheduleRender();
    // Used only by perf/bench.mjs.
    Object.assign(window, { __bench: { select: (i: number) => onSelect([data.nodes[(i * 97) % data.nodes.length]!.id]) } });
    let dragged: string | null = null;
    let moved = false;
    renderer.on("enterNode", ({ node }) => setHover(node));
    renderer.on("leaveNode", () => setHover(null));
    renderer.on("downNode", ({ node }) => {
      dragged = node;
      moved = false;
      // Freeze the bounding box so dragging does not rescale the graph.
      if (!renderer.getCustomBBox()) renderer.setCustomBBox(renderer.getBBox());
    });
    renderer.on("moveBody", ({ event, preventSigmaDefault }) => {
      if (!dragged) return;
      moved = true;
      graph.mergeNodeAttributes(dragged, renderer.viewportToGraph(event));
      preventSigmaDefault();
      event.original.preventDefault();
    });
    const release = () => { dragged = null; };
    window.addEventListener("mouseup", release);
    renderer.on("clickNode", ({ node, event }) => {
      if (moved) return;
      const e = event.original as MouseEvent;
      onSelect(toggleSelection(selection.current, node, e.shiftKey || e.ctrlKey || e.metaKey));
    });
    renderer.on("clickStage", () => onSelect([]));
    const worker = runLayout();
    return () => { worker.terminate(); window.removeEventListener("mouseup", release); renderer.kill(); sigma.current = null; };
  }, [data, onSelect, runLayout]);

  const visible = visibleNodes(data, selected, { isolate, hideDisconnected });

  useEffect(() => {
    const renderer = sigma.current;
    if (!renderer) return;
    const shown = visibleNodes(data, selected, { isolate, hideDisconnected });
    const focus = selected.length > 0 ? selected : hover ? [hover] : [];
    const lit = highlighted(data, focus, direction);
    const chosen = new Set(focus);
    renderer.setSetting("nodeReducer", (id, attrs) => ({
      ...attrs,
      hidden: !shown.has(id),
      color: focus.length > 0 && !lit.has(id) ? "#2a3137" : attrs.color,
      label: focus.length > 0 && !lit.has(id) ? "" : attrs.label,
      forceLabel: chosen.has(id) || id === hover || (focus.length === 0 && hubs.has(id)),
      highlighted: false,
      zIndex: chosen.has(id) ? 1 : 0,
    }));
    renderer.setSetting("edgeReducer", (edge, attrs) => {
      const [source, target] = renderer.getGraph().extremities(edge);
      if (focus.length === 0) return attrs;
      const active = (direction !== "incoming" && chosen.has(source!)) || (direction !== "outgoing" && chosen.has(target!));
      return active ? { ...attrs, color: chosen.has(source!) ? "#00e5a0" : "#29c8e8", size: 1.4 } : { ...attrs, hidden: true };
    });
    overlay.current?.invalidate();
  }, [data, selected, hover, direction, isolate, hideDisconnected, hubs]);

  const zoomIn = () => void sigma.current?.getCamera().animatedZoom();
  const zoomOut = () => void sigma.current?.getCamera().animatedUnzoom();
  const fit = () => void sigma.current?.getCamera().animatedReset();
  const resetLayout = () => { sigma.current?.setCustomBBox(null); runLayout(); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); searchBox.current?.focus(); return; }
      if (e.key === "Escape") { setQuery(""); onSelect([]); return; }
      if (typing || e.ctrlKey || e.metaKey) return;
      if (e.key === "+" || e.key === "=") zoomIn();
      else if (e.key === "-") zoomOut();
      else if (e.key === "0") fit();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onSelect]);

  const pick = (id: string) => {
    setQuery("");
    setIsolate(false);
    setHide(false);
    onSelect([id]);
    const position = sigma.current?.getNodeDisplayData(id);
    if (position) void sigma.current?.getCamera().animate({ x: position.x, y: position.y, ratio: 0.35 });
  };
  const hovered = data.nodes.find((n) => n.id === hover);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1 px-2 pb-2">
        <button onClick={zoomIn} aria-label="Zoom in">+</button>
        <button onClick={zoomOut} aria-label="Zoom out">−</button>
        <button onClick={fit}>Fit</button>
        <button onClick={resetLayout}>Reset layout</button>
        {(["both", "incoming", "outgoing"] as const).map((d) => (
          <button key={d} aria-pressed={direction === d} className={direction === d ? "!border-accent" : ""} onClick={() => setDirection(d)}>
            {d[0]!.toUpperCase() + d.slice(1)}
          </button>
        ))}
        <button aria-pressed={isolate} disabled={!isolate && selected.length === 0} className={isolate ? "!border-accent" : ""} onClick={() => setIsolate(!isolate)}>Isolate module</button>
        <button aria-pressed={hideDisconnected} className={hideDisconnected ? "!border-accent" : ""} onClick={() => setHide(!hideDisconnected)}>Hide disconnected</button>
        <div className="relative ml-auto">
          <input ref={searchBox} aria-label="Search files" placeholder="Search files (Ctrl+K)" value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { const first = search(data, query)[0]; if (e.key === "Enter" && first) pick(first.id); }} />
          {query && (
            <ul className="absolute right-0 z-10 w-72 border border-line bg-panel2 font-mono">
              {search(data, query).map((n) => (
                <li key={n.id}><button className="w-full !border-0 text-left" onClick={() => pick(n.id)}>{n.id}</button></li>
              ))}
              {search(data, query).length === 0 && <li className="p-2 text-muted">No matching file</li>}
            </ul>
          )}
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={box} data-testid="graph-canvas" className="absolute inset-0" />
        <p className="pointer-events-none absolute left-3 top-2 border border-[#ffad45] bg-bg px-2 py-1 font-mono text-[11px] text-[#ffad45]">{notice}</p>
        <canvas ref={mini} data-testid="minimap" width={MINI.width} height={MINI.height} aria-label="Minimap"
          className="absolute bottom-2 right-2 cursor-pointer touch-none border border-line bg-panel" />
        {status && <p role="status" className="absolute inset-x-0 top-10 text-center text-muted">{status}</p>}
        {hovered && (
          <p className="pointer-events-none absolute bottom-2 left-3 border border-line bg-panel2 px-2 py-1 font-mono text-[11px]">
            {hovered.id}
          </p>
        )}
      </div>
      <p className="p-3 font-mono text-[11px] text-muted">
        {data.nodes.length} files, {data.links.length} links, {selected.length} selected, {visible.size} visible
      </p>
    </div>
  );
}
