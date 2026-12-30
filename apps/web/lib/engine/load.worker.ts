import { load, type Source } from "./loaders";

self.onmessage = async ({ data }: MessageEvent<Source>) => {
  try {
    const project = await load(data, (done) => self.postMessage({ done }));
    self.postMessage({ project });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : "Could not load the project." });
  }
};
