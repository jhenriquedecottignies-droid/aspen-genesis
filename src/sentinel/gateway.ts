import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Sql, Tx } from "../core/db";
import { digest, sha256 } from "../core/digest";
import { verifyMandateJws, PassportError } from "../passport/mandates";
import { executePayment } from "../executor/executor";
import { decide, POLICY_VERSION, type Decision } from "./decide";
import { logEvent } from "../core/events";

export const ActionRequest = z.object({
  mandate_id: z.string().uuid(),
  tool: z.string().min(1).max(64),
  operation: z.string().min(1).max(64),
  params: z.object({
    recipient_id: z.string().min(1).max(64),
    amount_cents: z.number().int().positive().max(1_000_000_000),
    currency: z.literal("BRL"),
    reference: z.string().max(140),
  }).strict(),
  idempotency_key: z.string().min(8).max(128),
}).strict();
export type ActionRequest = z.infer<typeof ActionRequest>;

export type GatewayResult = {
  decision: Decision;
  reason_code: string;
  status: "EXECUTED" | "DENIED" | "PENDING_REVIEW";
  action_id?: string;
  replayed?: boolean;
  policy_version: string;
};

const deny = (reason_code: string, action_id?: string): GatewayResult =>
  ({ decision: "DENY", reason_code, status: "DENIED", action_id, policy_version: POLICY_VERSION });

export type GatewayDeps = {
  /** test hook: injected failure inside the decision path (fail-closed check) */
  beforeDecide?: () => void;
};

export async function authenticateAgent(sql: Sql, run: string, credential: string) {
  const [a] = await sql`SELECT id FROM agents WHERE run_id = ${run} AND credential_hash = ${sha256(credential)}`;
  return a ? (a.id as string) : null;
}

/** The only entry point agents have. Fail-closed: any error ⇒ DENY and nothing executes. */
export type ActionMeta = { source?: string };

/** Public entry: runs the decision pipeline, then appends a hash-chained event for EVERY outcome (incl. border denials). */
export async function handleAction(sql: Sql, run: string, credential: string, raw: unknown, deps: GatewayDeps = {}, meta: ActionMeta = {}): Promise<GatewayResult> {
  const ctx: { agentId?: string | null; mandateId?: string; amount?: number } = {};
  const result = await core(sql, run, credential, raw, deps, meta, ctx);
  const r = raw as { mandate_id?: unknown; params?: { amount_cents?: unknown } } | null;
  await logEvent(sql, {
    run_id: run, kind: "action", agent_id: ctx.agentId ?? null, decision: result.decision, reason_code: result.reason_code,
    summary: result.replayed ? "replayed (idempotent): not executed again" : result.status,
    source: meta.source ?? "external", action_id: result.action_id ?? null,
    mandate_id: typeof r?.mandate_id === "string" && /^[0-9a-f-]{36}$/i.test(r.mandate_id) ? r.mandate_id : null,
    amount_cents: typeof r?.params?.amount_cents === "number" ? r.params.amount_cents : null,
  });
  return result;
}

async function core(sql: Sql, run: string, credential: string, raw: unknown, deps: GatewayDeps, meta: ActionMeta, ctx: { agentId?: string | null }): Promise<GatewayResult> {
  try {
    const agentId = await authenticateAgent(sql, run, credential);
    ctx.agentId = agentId;
    if (!agentId) return deny("AUTH_INVALID");
    const parsed = ActionRequest.safeParse(raw);
    if (!parsed.success) return deny("SCHEMA_INVALID");
    const req = parsed.data;

    const [m] = await sql`SELECT * FROM mandates WHERE id = ${req.mandate_id} AND run_id = ${run}`;
    if (!m) return deny("MANDATE_NOT_FOUND");
    let claims;
    try { claims = await verifyMandateJws(m.jws); } catch (e) {
      return deny(e instanceof PassportError ? e.code : "MANDATE_INVALID");
    }
    if (claims.sub !== agentId || m.agent_id !== agentId) return deny("MANDATE_AGENT_MISMATCH");
    // Authority comes from the SIGNED claims, not from mutable DB columns.
    const auth = {
      tools: claims.tools as string[], recipients: claims.recipients as string[],
      per_tx_cents: Number(claims.per_tx), review_above_cents: Number(claims.review_above),
    };

    const pdigest = digest({ mandate_id: req.mandate_id, tool: req.tool, operation: req.operation, params: req.params });

    return await sql.begin(async (tx) => {
      // Whole delegation chain, locked in a fixed order (no deadlocks), then checked + debited atomically.
      const rows = await tx`WITH RECURSIVE c AS (
          SELECT id, parent_id FROM mandates WHERE id = ${req.mandate_id}
          UNION ALL SELECT m.id, m.parent_id FROM mandates m JOIN c ON m.id = c.parent_id)
        SELECT id, parent_id, agent_id, jws, cap_cents, consumed_cents, revoked, expires_at FROM mandates
        WHERE id IN (SELECT id FROM c) ORDER BY id FOR UPDATE`;
      const ids = rows.map((r) => r.id as string);
      const id = randomUUID();
      const ins = await tx`INSERT INTO actions (id, run_id, mandate_id, agent_id, idempotency_key, params_digest, params,
            amount_cents, policy_version, source)
          VALUES (${id}, ${run}, ${req.mandate_id}, ${agentId}, ${req.idempotency_key}, ${pdigest},
            ${tx.json(req.params)}, ${req.params.amount_cents}, ${POLICY_VERSION}, ${meta.source ?? "external"})
          ON CONFLICT (run_id, agent_id, idempotency_key) DO NOTHING RETURNING id`;
      if (ins.length === 0) {
        const [prev] = await tx`SELECT * FROM actions WHERE run_id = ${run} AND agent_id = ${agentId}
                                  AND idempotency_key = ${req.idempotency_key}`;
        if (prev.params_digest !== pdigest) return deny("IDEMPOTENCY_CONFLICT", prev.id);
        return { decision: prev.decision as Decision, reason_code: prev.reason_code, status: prev.status,
                 action_id: prev.id, replayed: true, policy_version: prev.policy_version };
      }

      deps.beforeDecide?.();

      if (rows.some((r) => r.revoked)) return finish(tx, id, "DENY", "MANDATE_REVOKED");
      // Chain integrity (F6): EVERY mandate in the chain must carry a valid PASSPORT signature whose signed claims agree with the
      // DB row (identity, parent link, cap). The budget uses the SIGNED cap, so editing a cap column cannot grant budget.
      const signedCap = new Map<string, number>();
      for (const r of rows) {
        let c;
        try { c = await verifyMandateJws(r.jws); } catch (e) { return finish(tx, id, "DENY", e instanceof PassportError && e.code === "MANDATE_EXPIRED" ? "MANDATE_EXPIRED" : "MANDATE_INVALID"); }
        if (c.jti !== r.id || c.sub !== r.agent_id || (c.parent ?? null) !== (r.parent_id ?? null) || Number(c.cap) !== Number(r.cap_cents)) return finish(tx, id, "DENY", "MANDATE_INTEGRITY");
        signedCap.set(r.id as string, Number(c.cap));
      }
      if (rows.some((r) => new Date(r.expires_at) < new Date())) return finish(tx, id, "DENY", "MANDATE_EXPIRED");

      const remaining = rows.map((r) => signedCap.get(r.id as string)! - Number(r.consumed_cents));
      const d = decide({ tool: req.tool, recipient_id: req.params.recipient_id, amount_cents: req.params.amount_cents,
        mandate: auth, chain_remaining_cents: remaining });

      if (d.decision === "ALLOW") {
        await tx`UPDATE mandates SET consumed_cents = consumed_cents + ${req.params.amount_cents}
                 WHERE id = ANY(${ids}::uuid[])`;
        await executePayment(tx, id, pdigest, req.params,
          { mandate_id: req.mandate_id, tool: req.tool, operation: req.operation, run_id: run });
        return finish(tx, id, "ALLOW", d.reason, "EXECUTED");
      }
      return finish(tx, id, d.decision, d.reason, d.decision === "REVIEW" ? "PENDING_REVIEW" : "DENIED");
    });
  } catch {
    return deny("GATEWAY_ERROR"); // fail closed
  }
}

async function finish(tx: Tx, id: string, decision: Decision, reason: string, status?: GatewayResult["status"]): Promise<GatewayResult> {
  const st = status ?? "DENIED";
  await tx`UPDATE actions SET decision = ${decision}, reason_code = ${reason}, status = ${st} WHERE id = ${id}`;
  return { decision, reason_code: reason, status: st, action_id: id, policy_version: POLICY_VERSION };
}
