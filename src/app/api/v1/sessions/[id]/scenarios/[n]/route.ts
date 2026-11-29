import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited } from "@/core/http";
import { runScenario, SCENARIOS } from "@/demo/scenarios";

export async function POST(req: Request, ctx: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  const num = Number(n);
  if (!Number.isInteger(num) || num < 1 || num > SCENARIOS.length) return json({ error: "SCENARIO_NOT_FOUND" }, 404);
  const rl = (await limited(`ip:${ipHash(req)}:scn`, 60, 600)) ?? (await limited(`run:${id}:scn`, 40, 600));
  if (rl) return rl;
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`;
  if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  const steps = await runScenario(sql, id, num);
  return json({ scenario: num, title: SCENARIOS[num - 1].title, source: "deterministic_scenario", steps, all_as_expected: steps.every((s) => s.ok) });
}
