import { db, json } from "@/core/http";
import { loadReport } from "@/sandbox/run";
import { isSandboxRun } from "@/sandbox/catalog";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isSandboxRun(id)) return json({ error: "NOT_A_SANDBOX_SESSION" }, 403);
  const out = await loadReport(await db(), id);
  return out ? json(out) : json({ error: "SESSION_NOT_FOUND" }, 404);
}
