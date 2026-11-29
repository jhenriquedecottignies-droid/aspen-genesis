import { requireAdmin } from "@/core/admin";
import { db, ipHash, json, limited } from "@/core/http";
import { runCrashTest } from "@/sandbox/run";
import { CRASH_TESTS, isSandboxRun } from "@/sandbox/catalog";

export const maxDuration = 60;
/** Runs ONE crash test against an isolated SANDBOX session ("t_…"). Operational sessions are refused, so a test can never touch them. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; test: string }> }) {
  const { id, test } = await ctx.params;
  { const deny = requireAdmin(req, id); if (deny) return deny; }
  if (!isSandboxRun(id)) return json({ error: "NOT_A_SANDBOX_SESSION" }, 403);
  const t = CRASH_TESTS.find((x) => x.id === test); if (!t) return json({ error: "TEST_NOT_FOUND" }, 404);
  const rl = (await limited(`ip:${ipHash(req)}:crashtest`, 80, 3600)) ?? (await limited(`run:${id}:crashtest`, 60, 3600)) ?? (t.mode === "real_llm" ? (await limited(`ip:${ipHash(req)}:flow`, 12, 3600)) : null);
  if (rl) return rl;
  const sql = await db(); const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`; if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  return json(await runCrashTest(sql, id, test));
}
