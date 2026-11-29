import { db, ipHash, json, limited } from "@/core/http";
import { withAdminCookie } from "@/core/admin";
import { createSession } from "@/core/session";

/** Creates an isolated session and hands the creating browser its ADMIN CAPABILITY (HttpOnly cookie). The body only carries the session id (a view capability). */
export async function POST(req: Request) {
  const rl = await limited(`ip:${ipHash(req)}:sessions`, 20, 3600);
  if (rl) return rl;
  const rg = await limited("global:sessions", 400, 3600);
  if (rg) return rg;
  const id = await createSession(await db());
  return withAdminCookie(json({ session_id: id }, 201), req, id);
}
