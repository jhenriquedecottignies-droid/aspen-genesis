import { createHmac, randomUUID } from "node:crypto";
import type { Sql } from "./db";
import { sha256 } from "./digest";
import { cleanupExpired } from "./cleanup";
import { issueRootMandate, delegate, type Mandate, type MandateSpec } from "../passport/mandates";

export const BRL = (r: number) => Math.round(r * 100);
export const AGENTS = [
  { id: "agent-a", name: "Compras A", kind: "fixture" },
  { id: "agent-b", name: "Compras B", kind: "fixture" },
  { id: "agent-c", name: "Compras C", kind: "fixture" },
  { id: "procurement-llm", name: "Procurement Agent (LLM)", kind: "llm" },
  { id: "finance-llm", name: "Finance Agent (LLM)", kind: "llm" },
] as const;
/** Agents that get a standing delegated mandate in the base session chain (finance-llm only gets runtime delegations). */
export const CHAIN_AGENTS = ["agent-a", "agent-b", "agent-c", "procurement-llm"];
export const RECIPIENTS = ["supplier-1", "supplier-2"];
export const POLICY = { cap: BRL(10000), perTx: BRL(5000), reviewAbove: BRL(4500) };

function secret() {
  const s = process.env.ASPEN_CRED_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("ASPEN_CRED_SECRET missing");
  return s ?? "dev-only-secret";
}
/** Agent credentials are derived (HMAC) so server-side runners can act as an agent without storing secrets in the DB. */
export const credentialFor = (run: string, agentId: string) =>
  "agc_" + createHmac("sha256", secret()).update(`${run}:${agentId}`).digest("hex");

export const baseSpec = (agent_id: string, over: Partial<MandateSpec> = {}): MandateSpec => ({
  agent_id, cap_cents: POLICY.cap, per_tx_cents: POLICY.perTx, review_above_cents: POLICY.reviewAbove,
  tools: ["payments.transfer"], recipients: RECIPIENTS, expires_at: new Date(Date.now() + 6 * 3600_000), ...over,
});

export async function registerAgents(sql: Sql, run: string) {
  for (const a of AGENTS)
    await sql`INSERT INTO agents (id, run_id, display_name, credential_hash, kind)
              VALUES (${a.id}, ${run}, ${a.name}, ${sha256(credentialFor(run, a.id))}, ${a.kind}) ON CONFLICT DO NOTHING`;
}

/** Root mandate + one delegated child per agent (the shared budget lives on the root). */
export async function buildChain(sql: Sql, run: string, label: string, agents: string[] = CHAIN_AGENTS) {
  const root = await issueRootMandate(sql, run, baseSpec(agents[0]));
  await sql`UPDATE mandates SET label = ${label + " · root"} WHERE id = ${root.id}`;
  const kids: Record<string, Mandate> = {};
  for (const a of agents) {
    kids[a] = await delegate(sql, root.id, baseSpec(a, { expires_at: root.expires_at }));
    await sql`UPDATE mandates SET label = ${label + " · " + a} WHERE id = ${kids[a].id}`;
  }
  return { root, kids };
}

/** Creates an isolated demo session. No network identifier is stored with the session (Order 011-A privacy patch). */
export async function createSession(sql: Sql) {
  // housekeeping: drop expired sessions (older than 24 h) opportunistically; the daily cron does the rest
  await cleanupExpired(sql, 20).catch(() => {});
  const run = "s_" + randomUUID().replace(/-/g, "").slice(0, 16);
  await sql`INSERT INTO runs (id) VALUES (${run})`;
  await registerAgents(sql, run);
  await buildChain(sql, run, "Session");
  return run;
}

export async function deleteRun(sql: Sql, run: string) {
  await sql`DELETE FROM executions WHERE run_id = ${run}`;
  await sql`DELETE FROM reviews WHERE run_id = ${run}`;
  await sql`DELETE FROM actions WHERE run_id = ${run}`;
  await sql`DELETE FROM events WHERE run_id = ${run}`;
  await sql`DELETE FROM llm_usage WHERE run_id = ${run}`;
  await sql`DELETE FROM mandates WHERE run_id = ${run}`;
  await sql`DELETE FROM agents WHERE run_id = ${run}`;
  await sql`DELETE FROM runs WHERE id = ${run}`;
}

export async function getState(sql: Sql, run: string) {
  const [r] = await sql`SELECT id, created_at FROM runs WHERE id = ${run}`;
  if (!r) return null;
  const agents = await sql`SELECT id, display_name, kind FROM agents WHERE run_id = ${run} ORDER BY id`;
  const mandates = await sql`SELECT id, parent_id, agent_id, label, cap_cents, per_tx_cents, review_above_cents, consumed_cents,
      revoked, expires_at, tools, recipients, jws FROM mandates WHERE run_id = ${run} ORDER BY created_at, id`;
  const pending = await sql`SELECT a.id, a.agent_id, a.amount_cents, a.params->>'recipient_id' AS recipient_id, a.params->>'reference' AS reference,
      a.tool, a.params_digest, a.mandate_id, a.created_at, a.review_expires_at,
      (SELECT MIN(m.cap_cents - m.consumed_cents) FROM mandates m WHERE m.id IN (
         WITH RECURSIVE c AS (SELECT id, parent_id FROM mandates WHERE id = a.mandate_id UNION ALL SELECT x.id, x.parent_id FROM mandates x JOIN c ON x.id = c.parent_id) SELECT id FROM c)) AS authority_available_cents
    FROM actions a WHERE a.run_id = ${run} AND a.status = 'PENDING_REVIEW' ORDER BY a.created_at DESC LIMIT 50`;
  const history = await sql`SELECT r.action_id, r.outcome, r.reason_code, r.decided_at, a.agent_id, a.amount_cents, a.params->>'recipient_id' AS recipient_id
    FROM reviews r JOIN actions a ON a.id = r.action_id WHERE r.run_id = ${run} ORDER BY r.decided_at DESC LIMIT 20`;
  const events = await sql`SELECT id, ts, kind, agent_id, decision, reason_code, summary, source, amount_cents, mandate_id
      FROM events WHERE run_id = ${run} ORDER BY id DESC LIMIT 80`;
  const [ex] = await sql`SELECT COALESCE(SUM(amount_cents),0) AS total, COUNT(*)::int AS n FROM executions WHERE run_id = ${run}`;
  const [llm] = await sql`SELECT COUNT(*)::int AS calls, COALESCE(SUM(cost_micro_usd),0) AS micro FROM llm_usage WHERE run_id = ${run}`;
  const num = (v: unknown) => Number(v);
  return {
    run: r.id, created_at: r.created_at,
    agents,
    pending_reviews: pending.map((p) => ({ ...p, amount_cents: num(p.amount_cents), authority_available_cents: num(p.authority_available_cents) })),
    review_history: history.map((h) => ({ ...h, amount_cents: num(h.amount_cents) })),
    mandates: mandates.map(({ jws, ...m }) => ({ ...m, fingerprint: sha256(jws).slice(0, 12), alg: "EdDSA (Ed25519)", cap_cents: num(m.cap_cents), per_tx_cents: num(m.per_tx_cents),
      review_above_cents: num(m.review_above_cents), consumed_cents: num(m.consumed_cents) })),
    events: events.map((e) => ({ ...e, id: num(e.id), amount_cents: e.amount_cents == null ? null : num(e.amount_cents) })),
    executed: { total_cents: num(ex.total), count: ex.n, simulated: true },
    llm: { calls: llm.calls, est_cost_usd: num(llm.micro) / 1e6 },
  };
}
