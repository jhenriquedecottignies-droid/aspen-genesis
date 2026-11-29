import { createHmac, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getSql } from "./db";
import { hit } from "./ratelimit";

/**
 * Pseudonym of the client network address, used ONLY as a rate-limit key (never stored with sessions).
 * HMAC-SHA256 keyed with a server-side secret, so it cannot be reversed by enumerating IPv4 addresses without the secret.
 * It is still a pseudonymous identifier (personal data in some regimes), not anonymous. Key: ASPEN_IP_HMAC_SECRET if set,
 * otherwise derived (domain-separated) from ASPEN_CRED_SECRET; with neither (local dev) an ephemeral per-process key is used.
 * Rotating the secret simply resets the counters; the keys expire from `rate_limits` after ~2 days.
 */
let ephemeralKey: Buffer | null = null;
const ipKey = (): Buffer => {
  const s = process.env.ASPEN_IP_HMAC_SECRET || process.env.ASPEN_CRED_SECRET;
  if (s) return createHmac("sha256", s).update("aspen:rate-limit:ip:v1").digest();
  return (ephemeralKey ??= randomBytes(32));
};
export const ipHash = (req: Request) => {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  return createHmac("sha256", ipKey()).update(ip).digest("hex").slice(0, 24);
};
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Schema is applied out-of-band (`pnpm migrate`), never at request time. */
export const db = async () => getSql();

/**
 * Rate limits are a security control and are NOT relaxed for the public deployment. For repeatable validation from a single address on an isolated
 * preview, ASPEN_RATE_LIMIT_MULTIPLIER (>= 1) may scale the limits; it is ignored when VERCEL_ENV is "production" and when unset.
 */
export const effectiveLimit = (limit: number, key = "ip:", env: Record<string, string | undefined> = process.env) =>
  env.VERCEL_ENV === "production" || !(key.startsWith("ip:") || key.startsWith("global:")) ? limit      // only per-address and global limits scale; per-session limits are product behaviour and never change
    : Math.round(limit * Math.max(1, Number(env.ASPEN_RATE_LIMIT_MULTIPLIER) || 1));

/** Returns a 429 response if over limit, otherwise null. Fail-closed if the limiter itself fails. */
export async function limited(key: string, limit: number, windowSec: number) {
  try { return (await hit(await db(), key, effectiveLimit(limit, key), windowSec)) ? null : json({ error: "RATE_LIMITED", message: "Too many requests of this kind.", scope: key.split(":").filter((x) => !/^[0-9a-f]{20,}$/.test(x) && !/^(s|t)_/.test(x)).slice(-1)[0] ?? "request", retry_after_s: windowSec }, 429, { "Retry-After": String(windowSec) }); }
  catch { return json({ error: "LIMITER_UNAVAILABLE" }, 503); }
}
export async function readJson(req: Request, maxBytes = 4096): Promise<unknown | undefined> {
  const t = await req.text();
  if (t.length > maxBytes) return undefined;
  try { return JSON.parse(t); } catch { return undefined; }
}
