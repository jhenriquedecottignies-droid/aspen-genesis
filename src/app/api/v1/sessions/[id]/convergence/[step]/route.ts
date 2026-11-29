import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited } from "@/core/http";
import { convergenceStep, STEPS, type Step } from "@/demo/convergence";
import { isSandboxRun } from "@/sandbox/catalog";

/** One step of the integrated demonstration, on an OPERATIONAL session only (test sessions are refused). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; step: string }> }) {
  const { id, step } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  if (isSandboxRun(id)) return json({ error: "NOT_AN_OPERATIONAL_SESSION" }, 403);
  if (!(STEPS as readonly string[]).includes(step)) return json({ error: "STEP_NOT_FOUND" }, 404);
  const rl = (await limited(`ip:${ipHash(req)}:convergence`, 200, 3600)) ?? (await limited(`run:${id}:convergence`, 60, 3600)); if (rl) return rl;
  const sql = await db(); const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`; if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  const out = await convergenceStep(sql, id, step as Step);
  return json(out, out.http);
}
