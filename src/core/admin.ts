import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * ADMIN CAPABILITY (Order 014). Three different secrets with three different jobs:
 *   session id      names a session and lets whoever holds it READ it (a view capability; it is shown masked in the UI)
 *   admin capability proves the holder is the human console that CREATED the session; needed for every mutation of it
 *   agent credential identifies an agent to SENTINEL; it can never act as the admin capability (and is refused if presented)
 * The admin capability is an HMAC (key derived with domain separation from the server secret) over the session id, delivered as an HttpOnly,
 * SameSite=Strict cookie whose Path is the session's own API path. It cannot be derived from the session id without the server secret, is never
 * readable by page scripts, and is never sent cross-site. It is NOT enterprise IAM: there is no user identity, no per-person role and no rotation
 * other than deleting the session or rotating the server secret.
 */
const prod = () => process.env.NODE_ENV === "production";
const key = () => {
  const s = process.env.ASPEN_ADMIN_SECRET || process.env.ASPEN_CRED_SECRET;
  if (!s && prod()) throw new Error("ASPEN_ADMIN_SECRET or ASPEN_CRED_SECRET missing");
  return createHmac("sha256", s ?? "dev-only-secret").update("aspen:admin-capability:v1").digest();
};
export const adminToken = (run: string) => createHmac("sha256", key()).update("session:" + run).digest("base64url");
export const adminCookieName = (run: string) => "aspen_adm_" + run.replace(/[^A-Za-z0-9_]/g, "");
const MAX_AGE = 24 * 3600;

/** Attaches the admin capability for `run` to a response (Set-Cookie). */
export function withAdminCookie<T extends NextResponse>(res: T, req: Request, run: string): T {
  const secure = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https";
  res.cookies.set({ name: adminCookieName(run), value: adminToken(run), path: `/api/v1/sessions/${run}`, httpOnly: true, sameSite: "strict", maxAge: MAX_AGE, secure });
  return res;
}

const fail = (error: string, status: number, message: string) => NextResponse.json({ error, message }, { status, headers: { "Cache-Control": "no-store" } });
const parseCookies = (h: string | null) => Object.fromEntries((h ?? "").split(";").map((c) => { const i = c.indexOf("="); return i < 0 ? ["", ""] : [c.slice(0, i).trim(), c.slice(i + 1).trim()]; }));
const eq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/**
 * Gate for every MUTATION of a session. Returns a Response to send (refusal) or null (allowed). Order matters and nothing here leaks whether a session exists.
 *  1. an Authorization header means an agent-style caller: refused outright (agent credentials are never administrative)
 *  2. cross-site browser requests are refused (Sec-Fetch-Site / Origin), independent of CORS
 *  3. a request that carries a body must declare application/json (blocks "simple" cross-site form/text posts)
 *  4. the admin capability cookie must match
 */
export function requireAdmin(req: Request, run: string): NextResponse | null {
  if (req.headers.get("authorization")) return fail("AGENT_CREDENTIAL_NOT_ADMIN", 403, "Agent credentials are never administrative.");
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail("CROSS_SITE_REQUEST", 403, "Cross-site requests are not accepted for this operation.");
  const origin = req.headers.get("origin");
  if (origin) { const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host"); try { if (new URL(origin).host !== host) return fail("CROSS_SITE_REQUEST", 403, "Cross-site requests are not accepted for this operation."); } catch { return fail("CROSS_SITE_REQUEST", 403, "Bad Origin."); } }
  const ct = (req.headers.get("content-type") ?? "").toLowerCase(); const len = Number(req.headers.get("content-length") ?? "0");
  if ((ct && !ct.startsWith("application/json")) || ((len > 0 || req.headers.has("transfer-encoding")) && !ct))
    return fail("UNSUPPORTED_CONTENT_TYPE", 415, "Send JSON with Content-Type: application/json.");
  const got = parseCookies(req.headers.get("cookie"))[adminCookieName(run)];
  if (!got || !eq(got, adminToken(run))) return fail("ADMIN_CAPABILITY_REQUIRED", 401, "This browser does not hold the admin capability for this session (it was created elsewhere, or the cookie expired). Start a new session to act on it.");
  return null;
}
