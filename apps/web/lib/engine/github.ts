import type { RepositoryRef } from "@axiom/contracts";

export const MAX_DOWNLOAD = 50_000_000;
export interface RepoMeta { name: string; ref: string; sha: string; description: string; stars: number }

export class GitHubError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

/** Server side. Contacts only api.github.com and codeload.github.com. */
export async function fetchRepository(repo: RepositoryRef, ref: string | undefined, request: typeof fetch = fetch, token?: string) {
  const base = `https://api.github.com/repos/${repo.owner}/${repo.repo}`;
  const api = async (url: string) => {
    const res = await request(url, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    if (res.ok) return res.json();
    if (res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0")) {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      throw new GitHubError(`GitHub rate limit reached.${reset ? ` It resets at ${new Date(reset * 1000).toISOString()}.` : ""} Retry later, or set GITHUB_TOKEN in apps/web/.env.local.`, 429);
    }
    if (res.status === 404) throw new GitHubError("Repository not found, or it is private.", 404);
    if (res.status === 422) throw new GitHubError("That branch, tag or commit was not found.", 404);
    throw new GitHubError(`GitHub returned ${res.status}.`, 502);
  };
  const info = await api(base);
  if (info.private) throw new GitHubError("Private repositories are not supported yet.", 403);
  const wanted = ref || repo.branch || info.default_branch;
  const { sha } = await api(`${base}/commits/${encodeURIComponent(wanted)}`);
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new GitHubError("GitHub returned an unexpected commit id.", 502);

  // The token is not sent here: the archive of a public repository needs none.
  const res = await request(`https://codeload.github.com/${repo.owner}/${repo.repo}/zip/${sha}`,
    { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(60_000) });
  if (!res.ok || !res.body) throw new GitHubError(`The download failed (${res.status}).`, 502);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = res.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    if (size > MAX_DOWNLOAD) {
      await reader.cancel();
      throw new GitHubError("The repository archive is over 50 MB. Clone it and use Open folder instead.", 413);
    }
    chunks.push(part.value);
  }
  const meta: RepoMeta = { name: info.full_name, ref: wanted, sha, description: (info.description ?? "").slice(0, 200), stars: info.stargazers_count ?? 0 };
  return { meta, zip: new Blob(chunks as BlobPart[]) };
}
