import { analyse, isConfig, isSource } from "./deps";
import { load, type Source } from "./loaders";
import { createParser, type Parsed } from "./parse";

self.onmessage = async ({ data }: MessageEvent<Source>) => {
  try {
    const texts = new Map<string, Uint8Array>();
    const project = await load(data, (done) => self.postMessage({ done }),
      (path, bytes) => { if (isSource(path) || isConfig(path)) texts.set(path, bytes); });
    // Dependencies are optional: if the parser fails, the files still load and say so.
    try {
      if (project.files.some((f) => isSource(f.path))) {
        const parse = await createParser((file) => `${self.location.origin}/wasm/${file}`);
        const parsed = new Map<string, Parsed>(), configs = new Map<string, string>();
        const decoder = new TextDecoder();
        for (const [path, bytes] of texts) {
          if (isConfig(path)) configs.set(path, decoder.decode(bytes));
          else parsed.set(path, parse(path, decoder.decode(bytes)));
          if (parsed.size % 100 === 0) self.postMessage({ done: parsed.size });
        }
        project.deps = analyse(project.files.map((f) => f.path), parsed, configs);
        project.deps.sources = Object.fromEntries([...parsed.keys()].map((p) => [p, decoder.decode(texts.get(p))]));
      }
    } catch (e) {
      project.depsError = e instanceof Error ? e.message : "The parser failed.";
    }
    self.postMessage({ project });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : "Could not load the project." });
  }
};
