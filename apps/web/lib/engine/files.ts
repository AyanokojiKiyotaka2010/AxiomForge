export const LIMITS = { fileBytes: 1_000_000, files: 10_000, totalBytes: 200_000_000, zipBytes: 200_000_000, zipEntries: 50_000 };
export interface SourceFile { path: string; language: string; lines: number; bytes: number }
export interface Skipped { path: string; reason: string }
export interface Project { name: string; files: SourceFile[]; skipped: Skipped[]; deps?: import("./deps").Deps; depsError?: string }

export const EXCLUDED_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage", "vendor", "__pycache__", ".venv", "target"]);
const SECRET = /(^|\/)(\.env[^/]*|id_rsa|id_ed25519)$|\.(pem|key|p12|pfx)$/i;
const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|7z|jar|exe|dll|so|dylib|woff2?|ttf|otf|mp[34]|wasm|class|pyc)$/i;
const LANGUAGES: Record<string, string> = { ts: "TypeScript", tsx: "TypeScript", js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", py: "Python", go: "Go", rs: "Rust", java: "Java", kt: "Kotlin", cs: "C#", c: "C", h: "C", cpp: "C++", rb: "Ruby", php: "PHP", swift: "Swift", css: "CSS", scss: "SCSS", html: "HTML", json: "JSON", md: "Markdown", yml: "YAML", yaml: "YAML", sql: "SQL", sh: "Shell", ps1: "PowerShell" };

export const language = (path: string) => LANGUAGES[path.slice(path.lastIndexOf(".") + 1).toLowerCase()] ?? "Other";

function pathReason(path: string) {
  const parts = path.split("/");
  if (/^([a-z]:|\/)|\\/i.test(path) || parts.includes("..")) return "unsafe path";
  if (parts.slice(0, -1).some((p) => EXCLUDED_DIRS.has(p))) return "dependency or build folder";
  if (SECRET.test(path)) return "possible secret, not read";
  if (BINARY.test(path)) return "binary file type";
  return null;
}

/** Every file either ends up in `files` or in `skipped` with a reason. */
export function collector(name: string) {
  const project: Project = { name, files: [], skipped: [] };
  let count = 0, total = 0;
  const skip = (path: string, reason: string) => { project.skipped.push({ path, reason }); };
  return {
    project,
    skip,
    /** Decide from path and size, before any content is read. */
    check(path: string, size: number) {
      const reason = pathReason(path)
        ?? (size > LIMITS.fileBytes ? "over 1 MB" : count >= LIMITS.files ? "file limit reached" : total + size > LIMITS.totalBytes ? "total size limit reached" : null);
      if (reason) { skip(path, reason); return false; }
      count++; total += size;
      return true;
    },
    take(path: string, data: Uint8Array) {
      if (data.subarray(0, 8000).includes(0)) return skip(path, "binary content");
      let lines = data.length && data[data.length - 1] !== 10 ? 1 : 0;
      for (const byte of data) if (byte === 10) lines++;
      project.files.push({ path, language: language(path), lines, bytes: data.length });
    },
  };
}
