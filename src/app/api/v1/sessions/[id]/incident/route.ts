import { db, json } from "@/core/http";
import { loadIncident } from "@/blackbox/load";

/** BLACKBOX: read-only reconstruction of one session. Filters: agent, decision, kind, operation, upto (event id). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams; const s = (k: string) => { const v = q.get(k); return v && v.length <= 64 ? v : undefined; };
  const upto = s("upto") && /^\d{1,12}$/.test(s("upto")!) ? Number(s("upto")) : undefined;
  const out = await loadIncident(await db(), id, { agent: s("agent"), decision: s("decision"), kind: s("kind"), operation: s("operation"), upto });
  return out ? json(out) : json({ error: "SESSION_NOT_FOUND" }, 404);
}
