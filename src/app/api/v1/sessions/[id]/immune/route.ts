import { db, json } from "@/core/http";
import { loadImmune } from "@/immune/load";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const out = await loadImmune(await db(), id);
  return out ? json(out) : json({ error: "SESSION_NOT_FOUND" }, 404);
}
