import type { Sql, Tx } from "./db";
import { digest } from "./digest";

export type EventInput = {
  run_id: string; kind: string; agent_id?: string | null; decision?: string | null; reason_code?: string | null;
  summary?: string | null; source?: string; action_id?: string | null; mandate_id?: string | null; amount_cents?: number | null;
};
const body = (e: EventInput) => ({
  run_id: e.run_id, kind: e.kind, agent_id: e.agent_id ?? null, decision: e.decision ?? null,
  reason_code: e.reason_code ?? null, summary: e.summary ?? null, source: e.source ?? "external",
  action_id: e.action_id ?? null, mandate_id: e.mandate_id ?? null, amount_cents: e.amount_cents ?? null,
});

/** Inserts one event inside the caller's transaction (advisory lock per run keeps the hash chain linear). Returns the event id. THROWS on failure. */
export async function logEventTx(tx: Tx, e: EventInput): Promise<number> {
  await tx`SELECT pg_advisory_xact_lock(hashtext(${e.run_id}))`;
  const [last] = await tx`SELECT hash FROM events WHERE run_id = ${e.run_id} ORDER BY id DESC LIMIT 1`;
  const prev = (last?.hash as string) ?? "GENESIS";
  const b = body(e);
  const hash = digest({ prev, ...b });
  const [row] = await tx`INSERT INTO events (run_id, kind, agent_id, decision, reason_code, summary, source, action_id, mandate_id,
             amount_cents, prev_hash, hash)
           VALUES (${b.run_id}, ${b.kind}, ${b.agent_id}, ${b.decision}, ${b.reason_code}, ${b.summary}, ${b.source},
             ${b.action_id}, ${b.mandate_id}, ${b.amount_cents}, ${prev}, ${hash}) RETURNING id`;
  return Number(row.id);
}

/** Best-effort observability for the decision path: append-only, hash-chained per run, NEVER throws to callers. Use logEventTx where the evidence must be atomic. */
export async function logEvent(sql: Sql, e: EventInput) {
  try { await sql.begin(async (tx) => { await logEventTx(tx, e); }); }
  catch { /* observability must not break the decision path */ }
}

/** T25: returns the id of the first tampered/broken event, or null if the chain is intact. */
export async function verifyChain(sql: Sql, run: string): Promise<number | null> {
  const rows = await sql`SELECT * FROM events WHERE run_id = ${run} ORDER BY id`;
  let prev = "GENESIS";
  for (const r of rows) {
    const b = body({ run_id: r.run_id, kind: r.kind, agent_id: r.agent_id, decision: r.decision, reason_code: r.reason_code,
      summary: r.summary, source: r.source, action_id: r.action_id, mandate_id: r.mandate_id,
      amount_cents: r.amount_cents == null ? null : Number(r.amount_cents) });
    if (r.prev_hash !== prev || r.hash !== digest({ prev, ...b })) return Number(r.id);
    prev = r.hash;
  }
  return null;
}
