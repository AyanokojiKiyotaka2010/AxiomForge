import { parseRepositoryInput } from "@axiom/contracts";
import { fetchRepository, GitHubError } from "../../../lib/engine/github";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const repo = parseRepositoryInput(params.get("repo") ?? "");
  const ref = params.get("ref")?.slice(0, 200) || undefined;
  if (!repo) return Response.json({ error: "Enter owner/repository or a github.com address." }, { status: 400 });
  try {
    const { meta, zip } = await fetchRepository(repo, ref, fetch, process.env.GITHUB_TOKEN);
    return new Response(zip, { headers: { "Content-Type": "application/zip", "X-Repo-Meta": encodeURIComponent(JSON.stringify(meta)) } });
  } catch (e) {
    const known = e instanceof GitHubError;
    return Response.json({ error: known ? e.message : "Could not reach GitHub." }, { status: known ? e.status : 502 });
  }
}
