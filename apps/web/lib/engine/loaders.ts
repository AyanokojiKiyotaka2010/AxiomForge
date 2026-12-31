import { unzipSync } from "fflate";
import { collector, EXCLUDED_DIRS, LIMITS, type Project } from "./files";

export interface DirHandle { name: string; kind: "directory"; values(): AsyncIterable<DirHandle | FileHandle> }
export interface FileHandle { name: string; kind: "file"; getFile(): Promise<Blob> }
export type Source =
  | { kind: "handle"; handle: DirHandle }
  | { kind: "files"; name: string; files: { path: string; file: Blob }[] }
  | { kind: "zip"; name: string; file: Blob; stripRoot?: boolean };

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

export async function load(source: Source, progress: (done: number) => void = () => {}, keep: (path: string, data: Uint8Array) => void = () => {}): Promise<Project> {
  const c = collector(source.kind === "handle" ? source.handle.name : source.name);
  let done = 0;
  const tick = () => { if (++done % 100 === 0) progress(done); };
  const read = async (path: string, file: Blob) => {
    tick();
    if (!c.check(path, file.size)) return;
    try { const data = await bytes(file); c.take(path, data); keep(path, data); } catch { c.skip(path, "could not be read"); }
  };

  if (source.kind === "files") for (const f of source.files) await read(f.path, f.file);
  else if (source.kind === "handle") {
    const walk = async (dir: DirHandle, prefix: string) => {
      for await (const entry of dir.values()) {
        const path = prefix + entry.name;
        if (entry.kind === "file") await read(path, await entry.getFile());
        else if (EXCLUDED_DIRS.has(entry.name)) c.skip(`${path}/`, "folder not opened: dependency or build folder");
        else await walk(entry, `${path}/`);
      }
    };
    await walk(source.handle, "");
  } else {
    if (source.file.size > LIMITS.zipBytes) throw new Error("The ZIP is larger than 200 MB.");
    let entries = 0;
    const strip = source.stripRoot ? (path: string) => path.slice(path.indexOf("/") + 1) : (path: string) => path;
    // The filter runs before decompression, so oversized entries are never expanded.
    const out = unzipSync(await bytes(source.file), {
      filter: (entry) => {
        if (++entries > LIMITS.zipEntries) throw new Error("The ZIP has too many entries.");
        if (entry.name.endsWith("/")) return false;
        tick();
        return c.check(strip(entry.name), entry.originalSize);
      },
    });
    for (const [path, data] of Object.entries(out)) { c.take(strip(path), data); keep(strip(path), data); }
  }
  c.project.files.sort((a, b) => a.path.localeCompare(b.path));
  return c.project;
}
