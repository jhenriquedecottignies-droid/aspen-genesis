import { db, json } from "@/core/http";
import { cleanupExpired } from "@/core/cleanup";

/** Vercel Cron (daily). Requires CRON_SECRET; without it the route always answers 401. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "UNAUTHORIZED" }, 401);
  return json(await cleanupExpired(await db()));
}
