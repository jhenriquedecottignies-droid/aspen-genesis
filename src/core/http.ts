import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getSql } from "./db";
import { migrate } from "./migrate";
import { hit } from "./ratelimit";

export const ipHash = (req: Request) => {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  return createHash("sha256").update("ip:" + ip).digest("hex").slice(0, 24);
};
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

let migrated: Promise<void> | null = null;
/** Idempotent schema bootstrap (CREATE IF NOT EXISTS), once per instance. */
export const db = async () => { const s = getSql(); migrated ??= migrate(s); await migrated; return s; };

/** Returns a 429 response if over limit, otherwise null. Fail-closed if the limiter itself fails. */
export async function limited(key: string, limit: number, windowSec: number) {
  try { return (await hit(await db(), key, limit, windowSec)) ? null : json({ error: "RATE_LIMITED" }, 429); }
  catch { return json({ error: "LIMITER_UNAVAILABLE" }, 503); }
}
export async function readJson(req: Request, maxBytes = 4096): Promise<unknown | undefined> {
  const t = await req.text();
  if (t.length > maxBytes) return undefined;
  try { return JSON.parse(t); } catch { return undefined; }
}
