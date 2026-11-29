import type { Sql } from "../core/db";
import { verifyChain } from "../core/events";
import { reconstruct, type Filters, type Input } from "./reconstruct";

const n = (v: unknown) => Number(v);
/** Reads ONE session (every query is filtered by run_id). Never selects credentials, JWS or credential hashes. */
export async function loadIncident(sql: Sql, run: string, f: Filters = {}) {
  const [r] = await sql`SELECT id FROM runs WHERE id = ${run}`;
  if (!r) return null;
  const ev = await sql`SELECT id, ts, kind, agent_id, decision, reason_code, summary, source, action_id, mandate_id, amount_cents, hash, prev_hash FROM events WHERE run_id = ${run} ORDER BY id`;
  const ms = await sql`SELECT id, parent_id, agent_id, label, cap_cents, consumed_cents, revoked, created_at FROM mandates WHERE run_id = ${run}`;
  const ac = await sql`SELECT id, agent_id, mandate_id, amount_cents, tool, params->>'recipient_id' AS recipient_id, params->>'reference' AS reference, status, decision, reason_code FROM actions WHERE run_id = ${run}`;
  const ex = await sql`SELECT action_id, amount_cents, recipient_id, created_at FROM executions WHERE run_id = ${run}`;
  const inp: Input = {
    events: ev.map((e) => ({ ...e, id: n(e.id), ts: new Date(e.ts).toISOString(), amount_cents: e.amount_cents == null ? null : n(e.amount_cents) })) as Input["events"],
    mandates: ms.map((m) => ({ ...m, cap_cents: n(m.cap_cents), consumed_cents: n(m.consumed_cents), created_at: new Date(m.created_at).toISOString() })) as Input["mandates"],
    actions: ac.map((a) => ({ ...a, amount_cents: n(a.amount_cents) })) as Input["actions"],
    executions: ex.map((x) => ({ ...x, amount_cents: n(x.amount_cents), created_at: new Date(x.created_at).toISOString() })) as Input["executions"],
  };
  const broken = await verifyChain(sql, run);
  return { session: run, integrity: { intact: broken === null, first_broken_event: broken, method: "per-session SHA-256 hash chain, re-verified on this request" }, ...reconstruct(inp, f) };
}
