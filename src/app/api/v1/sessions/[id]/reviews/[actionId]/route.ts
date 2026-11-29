import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited, readJson } from "@/core/http";
import { decideReview } from "@/sentinel/review";

export async function POST(req: Request, ctx: { params: Promise<{ id: string; actionId: string }> }) {
  const { id, actionId } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  const rl = (await limited(`ip:${ipHash(req)}:review`, 60, 600)) ?? (await limited(`run:${id}:review`, 40, 600));
  if (rl) return rl;
  const b = (await readJson(req)) as { decision?: unknown; params_digest?: unknown } | undefined;
  if (!b || (b.decision !== "approve" && b.decision !== "reject") || typeof b.params_digest !== "string" || b.params_digest.length !== 64) return json({ error: "INVALID_REQUEST" }, 400);
  const r = await decideReview(await db(), id, actionId, { decision: b.decision, params_digest: b.params_digest });
  return json(r, r.http);
}
