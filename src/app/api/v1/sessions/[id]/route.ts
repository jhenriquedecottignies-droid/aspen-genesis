import { db, json } from "@/core/http";
import { requireAdmin } from "@/core/admin";
import { deleteRun, getState } from "@/core/session";
import { verifyChain } from "@/core/events";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sql = await db();
  const st = await getState(sql, id);
  if (!st) return json({ error: "SESSION_NOT_FOUND" }, 404);
  return json({ ...st, trail_intact: (await verifyChain(sql, id)) === null, llm_configured: !!process.env.OPENAI_API_KEY });
}

/** Ends a session and deletes all of its data (for example right after a recording). Requires the admin capability. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const deny = requireAdmin(req, id); if (deny) return deny;
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`; if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  await deleteRun(sql, id);
  return json({ deleted: true });
}
