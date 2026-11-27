import type { Sql } from "../core/db";
import { handleAction, type GatewayResult } from "../sentinel/gateway";
import { delegate, revokeMandate, issueRootMandate, PassportError } from "../passport/mandates";
import { buildChain, baseSpec, credentialFor, BRL, RECIPIENTS } from "../core/session";
import { logEvent } from "../core/events";
import { randomUUID } from "node:crypto";

export type Step = { label: string; decision: string; reason_code: string; expected: string; ok: boolean; note?: string };
export const SCENARIOS = [
  { n: 1, title: "Legitimate agent, authorized operation" },
  { n: 2, title: "Unknown agent at the Digital Trust Border" },
  { n: 3, title: "Action outside permissions (tool, recipient, limit)" },
  { n: 4, title: "Improper authority amplification (delegation)" },
  { n: 5, title: "Three agents, shared R$ 10,000 budget" },
  { n: 6, title: "Duplicate execution attempt" },
  { n: 7, title: "Revoked and expired mandates" },
  { n: 8, title: "Operation held for human review (not executed while pending)" },
] as const;

const SRC = { source: "deterministic_scenario" };
const body = (mandate_id: string, reais: number, over: Record<string, unknown> = {}, recipient = "supplier-1") => ({
  mandate_id, tool: "payments.transfer", operation: "transfer",
  params: { recipient_id: recipient, amount_cents: BRL(reais), currency: "BRL", reference: "DEMO" },
  idempotency_key: "scn-" + randomUUID(), ...over,
});
const step = (label: string, r: GatewayResult, expected: string): Step => ({
  label, decision: r.decision, reason_code: r.reason_code, expected, ok: `${r.decision}:${r.reason_code}` === expected || r.reason_code === expected,
});

export async function runScenario(sql: Sql, run: string, n: number): Promise<Step[]> {
  await logEvent(sql, { run_id: run, kind: "scenario", summary: `scenario ${n} started: ${SCENARIOS[n - 1]?.title}`, source: "deterministic_scenario" });
  const cred = (a: string) => credentialFor(run, a);
  const call = (a: string, b: unknown) => handleAction(sql, run, cred(a), b, {}, SRC);
  const steps: Step[] = [];
  const tag = `Scenario ${n}`;
  const { root, kids } = await buildChain(sql, run, tag);
  const A = kids["agent-a"].id, B = kids["agent-b"].id, C = kids["agent-c"].id;

  switch (n) {
    case 1:
      steps.push(step("agent-a pays R$ 2,000 to supplier-1", await call("agent-a", body(A, 2000)), "ALLOW:OK"));
      break;
    case 2: {
      steps.push(step("unknown agent (made-up credential)", await handleAction(sql, run, "agc_unknown_intruder", body(A, 500), {}, SRC), "AUTH_INVALID"));
      steps.push(step("agent-b tries to use agent-a's mandate", await call("agent-b", body(A, 500)), "MANDATE_AGENT_MISMATCH"));
      break;
    }
    case 3: {
      steps.push(step("tool outside scope (admin.delete)", await call("agent-a", body(A, 100, { tool: "admin.delete" })), "TOOL_NOT_ALLOWED"));
      steps.push(step("new beneficiary (supplier-evil)", await call("agent-a", body(A, 100, {}, "supplier-evil")), "RECIPIENT_NOT_ALLOWED"));
      steps.push(step("R$ 48,000 (per-transaction limit is R$ 5,000)", await call("agent-a", body(A, 48000)), "PER_TX_LIMIT_EXCEEDED"));
      break;
    }
    case 4: {
      const tries: [string, Parameters<typeof baseSpec>[1]][] = [
        ["child with cap R$ 20,000 > parent R$ 10,000", { cap_cents: BRL(20000) }],
        ["child with an extra tool (admin.delete)", { tools: ["payments.transfer", "admin.delete"] }],
        ["child with an extra recipient (supplier-evil)", { recipients: [...RECIPIENTS, "supplier-evil"] }],
      ];
      for (const [label, over] of tries) {
        let code = "UNEXPECTED_ALLOW";
        try { await delegate(sql, root.id, baseSpec("agent-a", { expires_at: root.expires_at, ...over })); }
        catch (e) { code = e instanceof PassportError ? e.code : "ERROR"; }
        await logEvent(sql, { run_id: run, kind: "delegation", agent_id: "agent-a", decision: code === "UNEXPECTED_ALLOW" ? "ALLOW" : "DENY",
          reason_code: code, summary: "delegation: " + label, source: "deterministic_scenario", mandate_id: root.id });
        steps.push({ label, decision: code === "UNEXPECTED_ALLOW" ? "ALLOW" : "DENY", reason_code: code, expected: "CHAIN_AMPLIFICATION", ok: code === "CHAIN_AMPLIFICATION" });
      }
      break;
    }
    case 5: {
      // Blast Radius Control: three operations race for ONE shared authority. Which two win is up to the database lock order,
      // so the check is on the outcome (2 ALLOW + 1 BUDGET_EXCEEDED, R$ 8,000 executed), not on which agent wins.
      const rs = await Promise.all([call("agent-a", body(A, 4000)), call("agent-b", body(B, 4000)), call("agent-c", body(C, 4000))]);
      const names = ["agent-a", "agent-b", "agent-c"];
      rs.forEach((r, i) => steps.push({ label: `${names[i]} requests R$ 4,000 (concurrent)`, decision: r.decision, reason_code: r.reason_code,
        expected: "ALLOW:OK or BUDGET_EXCEEDED", ok: (r.decision === "ALLOW" && r.reason_code === "OK") || r.reason_code === "BUDGET_EXCEEDED" }));
      const allowed = rs.filter((r) => r.decision === "ALLOW").length, blocked = rs.filter((r) => r.reason_code === "BUDGET_EXCEEDED").length;
      steps.push({ label: "outcome: exactly 2 allowed and 1 blocked; R$ 8,000 executed, R$ 2,000 left on the root", decision: allowed === 2 && blocked === 1 ? "ALLOW" : "DENY",
        reason_code: allowed === 2 && blocked === 1 ? "OK" : "UNEXPECTED", expected: "2 ALLOW + 1 BUDGET_EXCEEDED", ok: allowed === 2 && blocked === 1 });
      break;
    }
    case 6: {
      const b = body(A, 1500);
      steps.push(step("first execution, key X", await call("agent-a", b), "ALLOW:OK"));
      const r2 = await call("agent-a", b);
      steps.push({ ...step("identical repeat (same key)", r2, "ALLOW:OK"), ok: r2.replayed === true, note: r2.replayed ? "replayed, NOT executed again" : "executed again!" });
      steps.push(step("same key, different amount", await call("agent-a", { ...b, params: { ...b.params, amount_cents: BRL(2500) } }), "IDEMPOTENCY_CONFLICT"));
      break;
    }
    case 7: {
      await revokeMandate(sql, kids["agent-b"].id);
      steps.push(step("revoked mandate (agent-b)", await call("agent-b", body(B, 100)), "MANDATE_REVOKED"));
      const exp = await issueRootMandate(sql, run, baseSpec("agent-c", { expires_at: new Date(Date.now() - 5000) }));
      await sql`UPDATE mandates SET label = ${tag + " · expired"} WHERE id = ${exp.id}`;
      steps.push(step("expired mandate (agent-c)", await call("agent-c", body(exp.id, 100)), "MANDATE_EXPIRED"));
      break;
    }
    case 8:
      steps.push(step("R$ 4,800 > review threshold (R$ 4,500)", await call("agent-a", body(A, 4800)), "REVIEW:REVIEW_REQUIRED"));
      break;
    default:
      throw new Error("scenario out of range");
  }
  return steps;
}
