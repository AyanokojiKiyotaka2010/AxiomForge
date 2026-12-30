"use client";
import { useEffect, useRef, useState } from "react";
import type { Project } from "../../lib/engine/files";
import type { DirHandle, Source } from "../../lib/engine/loaders";

export function LocalLoader({ onLoad }: { onLoad: (p: Project) => void }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const folder = useRef<HTMLInputElement>(null), zip = useRef<HTMLInputElement>(null);
  const stop = () => { worker.current?.terminate(); worker.current = null; setBusy(false); };
  useEffect(() => () => worker.current?.terminate(), []);

  const start = (source: Source) => {
    stop();
    const w = new Worker(new URL("../../lib/engine/load.worker.ts", import.meta.url));
    worker.current = w; setBusy(true); setStatus("Reading files…");
    w.onmessage = ({ data }: MessageEvent<{ done?: number; project?: Project; error?: string }>) => {
      if (data.done) return setStatus(`Read ${data.done} files…`);
      stop();
      setStatus(data.error ?? "");
      if (data.project) onLoad(data.project);
    };
    w.onerror = () => { stop(); setStatus("Loading failed."); };
    w.postMessage(source);
  };
  const openFolder = async () => {
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirHandle> }).showDirectoryPicker;
    if (!picker) return folder.current?.click();
    try { start({ kind: "handle", handle: await picker.call(window) }); } catch { /* picker closed */ }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={openFolder} disabled={busy}>Open folder</button>
      <button onClick={() => zip.current?.click()} disabled={busy}>Open ZIP</button>
      {busy && <button onClick={() => { stop(); setStatus("Cancelled."); }}>Cancel</button>}
      {status && <span role="status" className="text-[11px] text-muted">{status}</span>}
      <input ref={folder} type="file" hidden data-testid="folder-input" {...{ webkitdirectory: "" }} onChange={(e) => {
        const list = Array.from(e.target.files ?? []);
        e.target.value = "";
        const root = list[0]?.webkitRelativePath.split("/")[0];
        if (root) start({ kind: "files", name: root, files: list.map((file) => ({ path: file.webkitRelativePath.slice(root.length + 1), file })) });
      }} />
      <input ref={zip} type="file" accept=".zip" hidden data-testid="zip-input" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) start({ kind: "zip", name: file.name, file });
      }} />
    </div>
  );
}
