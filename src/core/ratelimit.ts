import type { Sql } from "./db";

/** Fixed-window counter in Postgres (works across serverless instances). Returns true if allowed. */
export async function hit(sql: Sql, key: string, limit: number, windowSec: number): Promise<boolean> {
  const w = Math.floor(Date.now() / 1000 / windowSec);
  const [r] = await sql`INSERT INTO rate_limits (key, window_start, count) VALUES (${key}, ${w}, 1)
    ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`;
  if (Math.random() < 0.02) await sql`DELETE FROM rate_limits WHERE window_start < ${w - 2}`.catch(() => {});
  return Number(r.count) <= limit;
}
