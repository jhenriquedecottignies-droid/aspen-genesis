import { db, json } from "@/core/http";
import { getState } from "@/core/session";
import { verifyChain } from "@/core/events";

export const dynamic = "force-dynamic";
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sql = await db();
  const st = await getState(sql, id);
  if (!st) return json({ error: "SESSION_NOT_FOUND" }, 404);
  return json({ ...st, trail_intact: (await verifyChain(sql, id)) === null, llm_configured: !!process.env.OPENAI_API_KEY });
}
