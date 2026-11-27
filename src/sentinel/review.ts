import type { Sql } from "../core/db";
import { digest } from "../core/digest";
import { logEvent } from "../core/events";
import { executePayment } from "../executor/executor";
import { decide, POLICY_VERSION } from "./decide";
import { lockChain, verifyChainRows } from "./chain";

/**
 * Human authorization of a REVIEW operation.
 *  - Bound to ONE action and its exact parameters (params_digest must match, and is re-derived from the stored params).
 *  - Single use: the PENDING_REVIEW → final transition happens under row locks; reviews.action_id is UNIQUE.
 *  - NEVER widens authority: approval only disables the review-threshold rule. Identity, mandate chain (signatures, revocation,
 *    expiry), scope, per-tx limit and the shared budget are all re-validated at approval time, with the same code as the gateway.
 *  - LIMITATION (demo): the "human" is whoever holds the session link; there is no strong approver authentication or separation of duties.
 */
export type ReviewResult = { http: number; outcome: string; reason_code: string; action_id: string; executed?: boolean; decision?: "ALLOW" | "DENY"; policy_version: string };
export const APPROVER_REF = "session holder (demo, unauthenticated)";

export async function decideReview(sql: Sql, run: string, actionId: string, input: { decision: "approve" | "reject"; params_digest: string }, approver = APPROVER_REF): Promise<ReviewResult> {
  const base = { action_id: actionId, policy_version: POLICY_VERSION };
  const bad = (http: number, reason_code: string): ReviewResult => ({ ...base, http, outcome: "NO_CHANGE", reason_code });
  try {
    if (!/^[0-9a-f-]{36}$/i.test(actionId)) return bad(404, "REVIEW_NOT_FOUND");
    const [a0] = await sql`SELECT mandate_id FROM actions WHERE id = ${actionId} AND run_id = ${run}`;
    if (!a0) return bad(404, "REVIEW_NOT_FOUND");   // other sessions' actions are indistinguishable from missing ones

    const res = await sql.begin(async (tx): Promise<ReviewResult & { _agent?: string; _amount?: number }> => {
      const rows = await lockChain(tx, a0.mandate_id);                         // same lock order as the gateway
      const [a] = await tx`SELECT * FROM actions WHERE id = ${actionId} AND run_id = ${run} FOR UPDATE`;
      if (!a || a.status !== "PENDING_REVIEW") return bad(409, "NOT_PENDING");  // already decided / not a REVIEW / replay
      if (a.params_digest !== input.params_digest) return bad(409, "DIGEST_MISMATCH");
      const tool = a.tool ?? "payments.transfer", operation = a.operation ?? "transfer";
      const recomputed = digest({ mandate_id: a.mandate_id, tool, operation, params: a.params });
      const finalize = async (status: string, reason: string, outcome: string, decision: "ALLOW" | "DENY"): Promise<ReviewResult> => {
        await tx`UPDATE actions SET status = ${status}, decision = ${decision}, reason_code = ${reason} WHERE id = ${actionId}`;
        await tx`INSERT INTO reviews (action_id, run_id, outcome, reason_code, params_digest, approver_ref) VALUES (${actionId}, ${run}, ${outcome}, ${reason}, ${a.params_digest}, ${approver})`;
        return { ...base, http: 200, outcome, reason_code: reason, executed: status === "EXECUTED", decision };
      };
      if (recomputed !== a.params_digest) return finalize("DENIED", "PARAMS_TAMPERED", "APPROVED_DENIED", "DENY"); // stored params no longer match what was reviewed
      if (new Date(a.review_expires_at) < new Date()) return finalize("EXPIRED", "REVIEW_EXPIRED", "EXPIRED", "DENY");
      if (input.decision === "reject") return finalize("REJECTED", "HUMAN_REJECTED", "REJECTED", "DENY");

      // ---- APPROVE: re-validate EVERYTHING now ----
      const [agent] = await tx`SELECT 1 FROM agents WHERE run_id = ${run} AND id = ${a.agent_id}`;
      if (!agent) return finalize("DENIED", "AUTH_INVALID", "APPROVED_DENIED", "DENY");
      const chk = await verifyChainRows(rows);
      if (!chk.ok) return finalize("DENIED", chk.reason, "APPROVED_DENIED", "DENY");
      const leaf = chk.claims.get(a.mandate_id);
      if (!leaf || leaf.sub !== a.agent_id) return finalize("DENIED", "MANDATE_AGENT_MISMATCH", "APPROVED_DENIED", "DENY");
      const d = decide({ tool, recipient_id: String(a.params.recipient_id), amount_cents: Number(a.amount_cents),
        mandate: { tools: leaf.tools as string[], recipients: leaf.recipients as string[], per_tx_cents: Number(leaf.per_tx), review_above_cents: Number(leaf.review_above) },
        chain_remaining_cents: chk.remaining, approved: true });
      if (d.decision !== "ALLOW") return finalize("DENIED", d.reason, "APPROVED_DENIED", "DENY");
      await tx`UPDATE mandates SET consumed_cents = consumed_cents + ${Number(a.amount_cents)} WHERE id = ANY(${chk.ids}::uuid[])`;
      await executePayment(tx, actionId, a.params_digest, a.params, { mandate_id: a.mandate_id, tool, operation, run_id: run });
      const r = await finalize("EXECUTED", "HUMAN_APPROVED", "APPROVED_EXECUTED", "ALLOW");
      return { ...r, _agent: a.agent_id, _amount: Number(a.amount_cents) };
    });
    const { _agent, _amount, ...out } = res;
    if (out.http === 200) await logEvent(sql, { run_id: run, kind: "review", agent_id: _agent ?? null, decision: out.decision, reason_code: out.reason_code, source: "human_authority",
      summary: `human authorization (${input.decision}) by ${approver}: ${out.outcome}`, action_id: actionId, amount_cents: _amount ?? null });
    return out;
  } catch {
    return bad(503, "GATEWAY_ERROR"); // fail closed: nothing executed (the transaction rolled back)
  }
}
