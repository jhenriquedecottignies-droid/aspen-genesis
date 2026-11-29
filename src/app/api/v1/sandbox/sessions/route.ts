import { db, ipHash, json, limited } from "@/core/http";
import { withAdminCookie } from "@/core/admin";
import { createSandboxSession } from "@/sandbox/run";

export async function POST(req: Request) {
  const rl = (await limited(`ip:${ipHash(req)}:sandbox`, 20, 3600)) ?? (await limited("global:sandbox", 300, 3600));
  if (rl) return rl;
  const id = await createSandboxSession(await db());
  return withAdminCookie(json({ session_id: id, kind: "sandbox" }, 201), req, id);
}
