import { z } from "zod";

export const repositoryRefSchema = z.object({
  owner: z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/),
  repo: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/).refine((v) => v !== "." && v !== ".."),
  branch: z.string().min(1).optional(),
});
export type RepositoryRef = z.infer<typeof repositoryRefSchema>;

export const findingStatusSchema = z.enum(["confirmed", "probable", "heuristic", "unverified"]);
export const findingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  severity: z.enum(["critical", "warning", "info"]),
  status: findingStatusSchema,
  evidence: z.array(z.object({ path: z.string().min(1), line: z.number().int().positive() })).min(1),
});
export type Finding = z.infer<typeof findingSchema>;

/** Accepts `owner/repo` or a github.com URL, optionally with /tree/<branch>. */
export function parseRepositoryInput(input: string): RepositoryRef | null {
  const text = input.trim();
  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/(.*)$/i.exec(text);
  if (!url && text.includes(":")) return null;
  const parts = (url?.[1] ?? text).split(/[?#]/)[0]!.replace(/\/+$/, "").split("/");
  const [owner, name, marker, ...rest] = parts;
  if (marker !== undefined && !(url && marker === "tree" && rest.length > 0)) return null;
  const result = repositoryRefSchema.safeParse({
    owner,
    repo: name?.replace(/\.git$/, ""),
    branch: rest.length > 0 ? rest.join("/") : undefined,
  });
  return result.success ? result.data : null;
}
