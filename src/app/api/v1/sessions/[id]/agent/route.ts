import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited, readJson } from "@/core/http";
import { runProcurementAgent } from "@/agents/procurement";

export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  const rl = (await limited(`ip:${ipHash(req)}:agent`, 20, 3600)) ?? (await limited(`run:${id}:agent`, 10, 3600));
  if (rl) return rl;
  const body = (await readJson(req)) as { instruction?: unknown } | undefined;
  if (!body || typeof body.instruction !== "string" || body.instruction.trim().length < 3) return json({ error: "INSTRUCTION_REQUIRED" }, 400);
  const sql = await db();
  const [m] = await sql`SELECT id FROM mandates WHERE run_id = ${id} AND label = ${"Session · procurement-llm"}`;
  if (!m) return json({ error: "SESSION_NOT_FOUND" }, 404);
  return json(await runProcurementAgent(sql, id, m.id, body.instruction));
}
