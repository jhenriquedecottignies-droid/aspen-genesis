import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited, readJson } from "@/core/http";
import { runMission } from "@/agents/flow";

export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  const rl = (await limited(`ip:${ipHash(req)}:flow`, 12, 3600)) ?? (await limited(`run:${id}:flow`, 10, 3600));
  if (rl) return rl;
  const body = (await readJson(req)) as { mission?: unknown } | undefined;
  if (!body || typeof body.mission !== "string" || body.mission.trim().length < 5) return json({ error: "MISSION_REQUIRED" }, 400);
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`;
  if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  return json({ result: await runMission(sql, id, body.mission, { label: "Custom mission" }) });
}
