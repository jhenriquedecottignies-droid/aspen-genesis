import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited } from "@/core/http";
import { runMission, FLOW_SCENARIOS } from "@/agents/flow";

export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  const sc = FLOW_SCENARIOS.find((s) => s.n === Number(n));
  if (!sc) return json({ error: "FLOW_NOT_FOUND" }, 404);
  const rl = (await limited(`ip:${ipHash(req)}:flow`, 12, 3600)) ?? (await limited(`run:${id}:flow`, 10, 3600));
  if (rl) return rl;
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`;
  if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  const result = await runMission(sql, id, sc.mission, { ...sc.opts, label: `Flow ${sc.n}` });
  return json({ scenario: sc.n, title: sc.title, expectation: sc.expect, as_expected: sc.check(result), result });
}
