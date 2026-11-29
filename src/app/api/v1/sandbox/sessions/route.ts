import { db, ipHash, json, limited } from "@/core/http";
import { createSandboxSession } from "@/sandbox/run";

export async function POST(req: Request) {
  const rl = (await limited(`ip:${ipHash(req)}:sandbox`, 20, 3600)) ?? (await limited("global:sandbox", 300, 3600));
  if (rl) return rl;
  return json({ session_id: await createSandboxSession(await db()), kind: "sandbox" }, 201);
}
