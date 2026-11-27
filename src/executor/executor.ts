import { randomUUID } from "node:crypto";
import type { Tx } from "../core/db";
import { digest } from "../core/digest";

/**
 * Simulated payment executor (NO real money moves). Not exposed over HTTP: only the
 * gateway calls it, inside the same DB transaction that consumes the budget.
 * It re-computes the params digest and refuses to run if params differ from what was authorized.
 */
export async function executePayment(tx: Tx, actionId: string, authorizedDigest: string, params: {
  recipient_id: string; amount_cents: number; currency: string; reference: string;
}, ctx: { mandate_id: string; tool: string; operation: string; run_id: string }) {
  const actual = digest({ mandate_id: ctx.mandate_id, tool: ctx.tool, operation: ctx.operation, params });
  if (actual !== authorizedDigest) throw new Error("DIGEST_MISMATCH");
  await tx`INSERT INTO executions (id, action_id, run_id, recipient_id, amount_cents)
           VALUES (${randomUUID()}, ${actionId}, ${ctx.run_id}, ${params.recipient_id}, ${params.amount_cents})`;
}
