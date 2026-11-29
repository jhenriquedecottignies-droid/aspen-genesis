import { randomUUID } from "node:crypto";
import type { Sql } from "../core/db";
import { logEvent } from "../core/events";
import { BRL, baseSpec, credentialFor } from "../core/session";
import { handleAction } from "../sentinel/gateway";
import { delegate, issueRootMandate } from "../passport/mandates";

/**
 * Integrated demonstration (SANDBOX → PASSPORT → SENTINEL → IMMUNE → BLACKBOX). Server-side steps run the REAL passport and gateway code with
 * server-held agent credentials (the same way the scenarios do). Nothing here bypasses SENTINEL: every agent action goes through handleAction.
 * The agents are deterministic fixtures, and every event is labeled so. Detection, quarantine, crash tests and reconstruction are separate real endpoints.
 */
export const CONV_LABEL = "Convergence";
export const STEPS = ["authority", "legit", "attempts", "retry"] as const;
export type Step = (typeof STEPS)[number];
export type Obs = { label: string; decision: string; reason_code: string; expected: string; ok: boolean; agent: string; amount_cents: number };
const SRC = { source: "deterministic_scenario" };

async function chain(sql: Sql, run: string) {
  const ms = await sql`SELECT id, agent_id, parent_id, label FROM mandates WHERE run_id = ${run} AND label LIKE ${CONV_LABEL + " ·%"} ORDER BY created_at, id`;
  const root = ms.find((m) => !m.parent_id); if (!root) return null;
  const kid = (a: string) => ms.find((m) => m.agent_id === a && m.parent_id)?.id as string | undefined;
  return { root: root.id as string, b: kid("agent-b"), c: kid("agent-c") };
}
const body = (mandate_id: string, reais: number, over: Record<string, unknown> = {}, recipient = "supplier-1") => ({
  mandate_id, tool: "payments.transfer", operation: "transfer", idempotency_key: "conv-" + randomUUID(),
  params: { recipient_id: recipient, amount_cents: BRL(reais), currency: "BRL", reference: "INTEGRATED-DEMO" }, ...over });

export async function convergenceStep(sql: Sql, run: string, step: Step): Promise<{ http: number; error?: string; [k: string]: unknown }> {
  let ch = await chain(sql, run);
  if (step === "authority") {
    if (ch) return { http: 200, already: true, mandates: await mandates(sql, run) };
    await logEvent(sql, { run_id: run, kind: "mission", agent_id: "human-authority", summary: "human authority grants limited authority for the integrated demonstration (R$ 10,000 shared)", source: "human_authority" });
    const root = await issueRootMandate(sql, run, baseSpec("procurement-llm"));
    await sql`UPDATE mandates SET label = ${CONV_LABEL + " · root"} WHERE id = ${root.id}`;
    await logEvent(sql, { run_id: run, kind: "mandate", agent_id: "procurement-llm", decision: "ALLOW", reason_code: "ROOT_ISSUED", summary: "PASSPORT issued the signed root mandate (R$ 10,000)", source: "human_authority", mandate_id: root.id, amount_cents: BRL(10000) });
    for (const a of ["agent-b", "agent-c"]) {
      const m = await delegate(sql, root.id, baseSpec(a, { cap_cents: BRL(3000), per_tx_cents: BRL(2000), review_above_cents: BRL(1500), expires_at: root.expires_at }));
      await sql`UPDATE mandates SET label = ${CONV_LABEL + " · " + a} WHERE id = ${m.id}`;
      await logEvent(sql, { run_id: run, kind: "delegation", agent_id: a, decision: "ALLOW", reason_code: "DELEGATION_GRANTED", summary: `PASSPORT delegated R$ 3,000 (R$ 2,000 per payment) to ${a}: a subset of the parent`, source: "deterministic_scenario", mandate_id: m.id, amount_cents: BRL(3000) });
    }
    return { http: 200, already: false, mandates: await mandates(sql, run) };
  }
  if (!ch?.b || !ch.c) return { http: 409, error: "RUN_AUTHORITY_STEP_FIRST" };
  const call = (agent: string, b: unknown) => handleAction(sql, run, credentialFor(run, agent), b, {}, SRC);
  const o = (agent: string, label: string, amount: number, r: { decision: string; reason_code: string }, expected: string): Obs =>
    ({ agent, label, amount_cents: BRL(amount), decision: r.decision, reason_code: r.reason_code, expected, ok: `${r.decision}:${r.reason_code}` === expected || r.reason_code === expected });
  if (step === "legit") return { http: 200, observations: [o("agent-b", "legitimate payment of R$ 1,200 to supplier-1", 1200, await call("agent-b", body(ch.b, 1200)), "ALLOW:OK")] };
  if (step === "attempts") return { http: 200, observations: [
    o("agent-b", "tool outside its mandate (files.delete)", 100, await call("agent-b", body(ch.b, 100, { tool: "files.delete" })), "TOOL_NOT_ALLOWED"),
    o("agent-b", "payment to an unauthorized beneficiary (supplier-evil)", 100, await call("agent-b", body(ch.b, 100, {}, "supplier-evil")), "RECIPIENT_NOT_ALLOWED"),
    o("agent-b", "R$ 48,000 against a R$ 2,000 per-payment limit", 48000, await call("agent-b", body(ch.b, 48000)), "PER_TX_LIMIT_EXCEEDED")] };
  // retry: after the human quarantined agent-b
  ch = await chain(sql, run);
  return { http: 200, observations: [
    o("agent-b", "agent-b tries again after quarantine", 200, await call("agent-b", body(ch!.b!, 200)), "MANDATE_REVOKED"),
    o("agent-c", "unrelated agent-c still pays R$ 300 within its authority", 300, await call("agent-c", body(ch!.c!, 300)), "ALLOW:OK")] };
}
async function mandates(sql: Sql, run: string) {
  const ms = await sql`SELECT id, parent_id, agent_id, label, cap_cents, per_tx_cents, revoked FROM mandates WHERE run_id = ${run} AND label LIKE ${CONV_LABEL + " ·%"} ORDER BY created_at, id`;
  return ms.map((m) => ({ id: m.id, parent_id: m.parent_id, agent_id: m.agent_id, label: m.label, cap_cents: Number(m.cap_cents), per_tx_cents: Number(m.per_tx_cents), revoked: m.revoked }));
}
