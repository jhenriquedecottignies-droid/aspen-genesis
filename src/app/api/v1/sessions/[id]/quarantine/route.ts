import { z } from "zod";
import { db, ipHash, json, limited, readJson } from "@/core/http";
import { requireAdmin } from "@/core/admin";
import { quarantine } from "@/immune/quarantine";

const Body = z.object({ agent_id: z.string().min(1).max(64), alert_id: z.string().max(80).regex(/^R\d:[\w-]+:\d+$/).optional(), include_shared: z.boolean().optional() }).strict();

/**
 * Supervised quarantine = administrative action. It requires the ADMIN CAPABILITY of the session (HttpOnly SameSite=Strict cookie held by the browser
 * that created it), which is a different secret from the session id and from any agent credential. See src/core/admin.ts for what this is and is not.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const deny = requireAdmin(req, id); if (deny) return deny;
  const sql = await db();
  const [r] = await sql`SELECT 1 FROM runs WHERE id = ${id}`; if (!r) return json({ error: "SESSION_NOT_FOUND" }, 404);
  const lim = (await limited(`ip:${ipHash(req)}:admin`, 240, 60)) ?? (await limited(`quar:${id}`, 30, 60)); if (lim) return lim;
  const b = Body.safeParse(await readJson(req)); if (!b.success) return json({ error: "BAD_REQUEST" }, 400);
  const out = await quarantine(sql, id, b.data.agent_id, { include_shared: b.data.include_shared, alert_id: b.data.alert_id });
  return json(out, out.http);
}
