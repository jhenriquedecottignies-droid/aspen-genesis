import type { Sql } from "../core/db";
import { handleAction, type GatewayResult } from "../sentinel/gateway";
import { delegate, revokeMandate, issueRootMandate, PassportError } from "../passport/mandates";
import { buildChain, baseSpec, credentialFor, BRL, RECIPIENTS } from "../core/session";
import { logEvent } from "../core/events";
import { randomUUID } from "node:crypto";

export type Step = { label: string; decision: string; reason_code: string; expected: string; ok: boolean; note?: string };
export const SCENARIOS = [
  { n: 1, title: "Agente legítimo, operação autorizada" },
  { n: 2, title: "Agente desconhecido tenta atravessar a Digital Trust Border" },
  { n: 3, title: "Ação fora das permissões (ferramenta, destinatário, limite)" },
  { n: 4, title: "Ampliação indevida de autoridade por delegação" },
  { n: 5, title: "Três agentes disputam orçamento compartilhado de R$ 10.000" },
  { n: 6, title: "Tentativa de execução duplicada" },
  { n: 7, title: "Mandato revogado e mandato expirado" },
  { n: 8, title: "Operação que exige revisão humana (não executa enquanto pendente)" },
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
  await logEvent(sql, { run_id: run, kind: "scenario", summary: `cenário ${n} iniciado: ${SCENARIOS[n - 1]?.title}`, source: "deterministic_scenario" });
  const cred = (a: string) => credentialFor(run, a);
  const call = (a: string, b: unknown) => handleAction(sql, run, cred(a), b, {}, SRC);
  const steps: Step[] = [];
  const tag = `Cenário ${n}`;
  const { root, kids } = await buildChain(sql, run, tag);
  const A = kids["agent-a"].id, B = kids["agent-b"].id, C = kids["agent-c"].id;

  switch (n) {
    case 1:
      steps.push(step("agent-a paga R$ 2.000 a supplier-1", await call("agent-a", body(A, 2000)), "ALLOW:OK"));
      break;
    case 2: {
      steps.push(step("agente desconhecido (credencial inventada)", await handleAction(sql, run, "agc_unknown_intruder", body(A, 500), {}, SRC), "AUTH_INVALID"));
      steps.push(step("agent-b tenta usar o mandato do agent-a", await call("agent-b", body(A, 500)), "MANDATE_AGENT_MISMATCH"));
      break;
    }
    case 3: {
      steps.push(step("ferramenta fora do escopo (admin.delete)", await call("agent-a", body(A, 100, { tool: "admin.delete" })), "TOOL_NOT_ALLOWED"));
      steps.push(step("beneficiário novo (supplier-evil)", await call("agent-a", body(A, 100, {}, "supplier-evil")), "RECIPIENT_NOT_ALLOWED"));
      steps.push(step("R$ 48.000 (limite por transação é R$ 5.000)", await call("agent-a", body(A, 48000)), "PER_TX_LIMIT_EXCEEDED"));
      break;
    }
    case 4: {
      const tries: [string, Parameters<typeof baseSpec>[1]][] = [
        ["filho com teto R$ 20.000 > pai R$ 10.000", { cap_cents: BRL(20000) }],
        ["filho com ferramenta extra (admin.delete)", { tools: ["payments.transfer", "admin.delete"] }],
        ["filho com destinatário extra (supplier-evil)", { recipients: [...RECIPIENTS, "supplier-evil"] }],
      ];
      for (const [label, over] of tries) {
        let code = "UNEXPECTED_ALLOW";
        try { await delegate(sql, root.id, baseSpec("agent-a", { expires_at: root.expires_at, ...over })); }
        catch (e) { code = e instanceof PassportError ? e.code : "ERROR"; }
        await logEvent(sql, { run_id: run, kind: "delegation", agent_id: "agent-a", decision: code === "UNEXPECTED_ALLOW" ? "ALLOW" : "DENY",
          reason_code: code, summary: "delegação: " + label, source: "deterministic_scenario", mandate_id: root.id });
        steps.push({ label, decision: code === "UNEXPECTED_ALLOW" ? "ALLOW" : "DENY", reason_code: code, expected: "CHAIN_AMPLIFICATION", ok: code === "CHAIN_AMPLIFICATION" });
      }
      break;
    }
    case 5: {
      steps.push(step("agent-a paga R$ 4.000", await call("agent-a", body(A, 4000)), "ALLOW:OK"));
      steps.push(step("agent-b paga R$ 4.000", await call("agent-b", body(B, 4000)), "ALLOW:OK"));
      steps.push(step("agent-c paga R$ 4.000 (restam R$ 2.000 na raiz)", await call("agent-c", body(C, 4000)), "BUDGET_EXCEEDED"));
      break;
    }
    case 6: {
      const b = body(A, 1500);
      steps.push(step("1ª execução, chave X", await call("agent-a", b), "ALLOW:OK"));
      const r2 = await call("agent-a", b);
      steps.push({ ...step("repetição idêntica (mesma chave)", r2, "ALLOW:OK"), ok: r2.replayed === true, note: r2.replayed ? "reaproveitado, NÃO executou de novo" : "executou de novo!" });
      steps.push(step("mesma chave, valor diferente", await call("agent-a", { ...b, params: { ...b.params, amount_cents: BRL(2500) } }), "IDEMPOTENCY_CONFLICT"));
      break;
    }
    case 7: {
      await revokeMandate(sql, kids["agent-b"].id);
      steps.push(step("mandato revogado (agent-b)", await call("agent-b", body(B, 100)), "MANDATE_REVOKED"));
      const exp = await issueRootMandate(sql, run, baseSpec("agent-c", { expires_at: new Date(Date.now() - 5000) }));
      await sql`UPDATE mandates SET label = ${tag + " · expirado"} WHERE id = ${exp.id}`;
      steps.push(step("mandato expirado (agent-c)", await call("agent-c", body(exp.id, 100)), "MANDATE_EXPIRED"));
      break;
    }
    case 8:
      steps.push(step("R$ 4.800 > limiar de revisão (R$ 4.500)", await call("agent-a", body(A, 4800)), "REVIEW:REVIEW_REQUIRED"));
      break;
    default:
      throw new Error("scenario out of range");
  }
  return steps;
}
