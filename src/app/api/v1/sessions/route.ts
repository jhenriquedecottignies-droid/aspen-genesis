import { db, ipHash, json, limited } from "@/core/http";
import { createSession } from "@/core/session";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const rl = await limited(`ip:${ipHash(req)}:sessions`, 20, 3600);
  if (rl) return rl;
  const rg = await limited("global:sessions", 400, 3600);
  if (rg) return rg;
  return json({ session_id: await createSession(await db(), ipHash(req)) }, 201);
}
