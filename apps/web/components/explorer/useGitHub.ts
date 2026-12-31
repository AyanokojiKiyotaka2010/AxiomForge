import { useEffect, useRef, useState } from "react";
import type { Project } from "../../lib/engine/files";
import type { RepoMeta } from "../../lib/engine/github";

export function useGitHub(onLoad: (project: Project, meta: RepoMeta) => void) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<[string, string] | null>(null);
  const current = useRef<{ abort: AbortController; worker?: Worker } | null>(null);
  const cancel = () => {
    current.current?.abort.abort();
    current.current?.worker?.terminate();
    current.current = null;
    setBusy(false); setStatus(""); setFailed(null);
  };
  useEffect(() => () => { current.current?.abort.abort(); current.current?.worker?.terminate(); }, []);

  const analyze = async (repo: string, ref: string) => {
    cancel();
    const job: { abort: AbortController; worker?: Worker } = { abort: new AbortController() };
    current.current = job;
    setBusy(true); setStatus("Downloading from GitHub…");
    try {
      const res = await fetch(`/api/github?${new URLSearchParams({ repo, ref })}`, { signal: job.abort.signal });
      if (!res.ok) throw new Error((await res.json()).error);
      const meta: RepoMeta = JSON.parse(decodeURIComponent(res.headers.get("x-repo-meta")!));
      const file = await res.blob();
      if (current.current !== job) return;
      setStatus("Reading files…");
      const project = await new Promise<Project>((done, fail) => {
        const worker = (job.worker = new Worker(new URL("../../lib/engine/load.worker.ts", import.meta.url)));
        worker.onmessage = ({ data }) => { if (data.project) done(data.project); else if (data.error) fail(new Error(data.error)); };
        worker.onerror = () => fail(new Error("Reading the archive failed."));
        worker.postMessage({ kind: "zip", name: meta.name, file, stripRoot: true });
      });
      job.worker?.terminate();
      setStatus(`Loaded ${meta.name} at ${meta.sha.slice(0, 7)}.`);
      onLoad(project, meta);
    } catch (e) {
      if (current.current !== job) return;
      job.worker?.terminate();
      setStatus((e as Error).message); setFailed([repo, ref]);
    }
    if (current.current === job) setBusy(false);
  };
  return { status, busy, analyze, cancel, retry: failed ? () => analyze(...failed) : null };
}
