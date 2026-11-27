import type { Sql } from "./db";

/** Deletes public sessions older than `hours` (default 24) and all their data, plus stale rate-limit windows. */
export async function cleanupExpired(sql: Sql, limit = 500, hours = 24) {
  const ids = (await sql`SELECT id FROM runs WHERE created_at < now() - make_interval(hours => ${hours}) LIMIT ${limit}`).map((r) => r.id as string);
  if (ids.length) {
    await sql.begin(async (tx) => {
      await tx`DELETE FROM executions WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM reviews WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM actions WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM events WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM llm_usage WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM mandates WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM agents WHERE run_id = ANY(${ids})`;
      await tx`DELETE FROM runs WHERE id = ANY(${ids})`;
    });
  }
  const w = Math.floor(Date.now() / 1000 / 60) - 2880; // keep ~2 days of windows (smallest unit = 1 min)
  const rl = await sql`DELETE FROM rate_limits WHERE window_start < ${Math.floor(Date.now() / 1000 / 3600) - 48} AND window_start < ${w}`;
  return { runs_deleted: ids.length, rate_limit_rows_deleted: rl.count };
}
