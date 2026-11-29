import { z } from "zod";
import { db, json, limited, readJson } from "@/core/http";
import { quarantine } from "@/immune/quarantine";

const Body = z.object({ agent_id: z.string().min(1).max(64), alert_id: z.string().max(80).regex(/^R\d:[\w-]+:\d+$/).optional(), include_shared: z.boolean().optional() }).strict();

/**
 * Supervised quarantine = administrative action of the HUMAN CONSOLE, authenticated by the session capability (the same capability that approves REVIEW
 * operations). An agent credential is never administrative: any request carrying an Authorization header is refused, and an agent never learns the
 * session id (credentials are derived server-side; the LLMs never see ids).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (req.headers.get("authorization")) return json({ error: "AGENT_CREDENTIAL_NOT_ADMIN" }, 403);
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`; if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  const lim = await limited(`quar:${id}`, 30, 60); if (lim) return lim;
  const b = Body.safeParse(await readJson(req)); if (!b.success) return json({ error: "BAD_REQUEST" }, 400);
  const out = await quarantine(sql, id, b.data.agent_id, { include_shared: b.data.include_shared, alert_id: b.data.alert_id });
  return json(out, out.http);
}
