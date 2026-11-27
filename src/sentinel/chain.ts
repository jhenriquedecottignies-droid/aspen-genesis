import type { Tx } from "../core/db";
import { verifyMandateJws, PassportError } from "../passport/mandates";

export type ChainRow = { id: string; parent_id: string | null; agent_id: string; jws: string; cap_cents: number | string; consumed_cents: number | string; revoked: boolean; expires_at: string | Date };

/** Locks the mandate and ALL its ancestors in ascending id order (same order everywhere ⇒ no deadlocks). Must run inside a transaction. */
export async function lockChain(tx: Tx, mandateId: string): Promise<ChainRow[]> {
  return (await tx`WITH RECURSIVE c AS (
      SELECT id, parent_id FROM mandates WHERE id = ${mandateId}
      UNION ALL SELECT m.id, m.parent_id FROM mandates m JOIN c ON m.id = c.parent_id)
    SELECT id, parent_id, agent_id, jws, cap_cents, consumed_cents, revoked, expires_at FROM mandates
    WHERE id IN (SELECT id FROM c) ORDER BY id FOR UPDATE`) as unknown as ChainRow[];
}

export type ChainCheck = { ok: true; ids: string[]; remaining: number[]; claims: Map<string, Record<string, unknown>> } | { ok: false; reason: string };

/**
 * Revocation, signature, signed-claim/DB agreement (F6) and validity for EVERY mandate in the chain; the budget uses the SIGNED cap.
 * Shared by the gateway and by human-approval re-validation so both paths enforce exactly the same rules.
 */
export async function verifyChainRows(rows: ChainRow[]): Promise<ChainCheck> {
  if (rows.some((r) => r.revoked)) return { ok: false, reason: "MANDATE_REVOKED" };
  const claims = new Map<string, Record<string, unknown>>(); const signedCap = new Map<string, number>();
  for (const r of rows) {
    let c;
    try { c = await verifyMandateJws(r.jws); } catch (e) { return { ok: false, reason: e instanceof PassportError && e.code === "MANDATE_EXPIRED" ? "MANDATE_EXPIRED" : "MANDATE_INVALID" }; }
    if (c.jti !== r.id || c.sub !== r.agent_id || (c.parent ?? null) !== (r.parent_id ?? null) || Number(c.cap) !== Number(r.cap_cents)) return { ok: false, reason: "MANDATE_INTEGRITY" };
    claims.set(r.id, c); signedCap.set(r.id, Number(c.cap));
  }
  if (rows.some((r) => new Date(r.expires_at) < new Date())) return { ok: false, reason: "MANDATE_EXPIRED" };
  return { ok: true, ids: rows.map((r) => r.id), remaining: rows.map((r) => signedCap.get(r.id)! - Number(r.consumed_cents)), claims };
}
