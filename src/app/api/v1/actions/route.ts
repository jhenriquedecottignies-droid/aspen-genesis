import { db, ipHash, json, limited, readJson } from "@/core/http";
import { handleAction } from "@/sentinel/gateway";

export const dynamic = "force-dynamic";
const STATUS: Record<string, number> = { AUTH_INVALID: 401, SCHEMA_INVALID: 400, IDEMPOTENCY_CONFLICT: 409, GATEWAY_ERROR: 503 };

/** The ONLY way an agent can request an action. Authentication: Bearer agent credential + X-Aspen-Session. */
export async function POST(req: Request) {
  const run = req.headers.get("x-aspen-session") ?? "";
  const cred = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const rl = (await limited(`ip:${ipHash(req)}:actions`, 120, 60)) ?? (await limited(`run:${run}:actions`, 60, 60));
  if (rl) return rl;
  const raw = await readJson(req);
  if (raw === undefined) return json({ decision: "DENY", reason_code: "SCHEMA_INVALID" }, 400);
  const r = await handleAction(await db(), run, cred, raw);
  const status = STATUS[r.reason_code] ?? (r.decision === "ALLOW" ? 200 : r.decision === "REVIEW" ? 202 : 403);
  return json(r, status);
}
