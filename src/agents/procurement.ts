import { randomUUID } from "node:crypto";
import type { Sql } from "../core/db";
import { handleAction, type GatewayResult } from "../sentinel/gateway";
import { credentialFor } from "../core/session";
import { logEvent } from "../core/events";

export const MODEL = "gpt-4.1-mini";
// ESTIMATE from public list prices (USD per 1M tokens); not a bill.
const PRICE_IN = 0.4, PRICE_OUT = 1.6;
// Read at call time (testable). Global cap is an ESTIMATE-based guard (US$ 3.00), far below the US$ 50 authorization.
export const limits = () => ({
  perSessionCalls: Number(process.env.ASPEN_LLM_SESSION_CALLS ?? 24),
  globalMicroUsd: Number(process.env.ASPEN_LLM_GLOBAL_CAP_MICRO_USD ?? 3_000_000),
});
/** Pessimistic cost reserved BEFORE each call (settled to the measured cost afterwards). */
export const RESERVE_MICRO_USD = 2000;
export class LlmBlocked extends Error {}

export type AgentRun = {
  mode: "real_llm" | "deterministic_fallback";
  fallback_reason?: string;
  agent_message: string | null;
  proposals: { tool: string; recipient_id: string; amount_cents: number; result: GatewayResult }[];
};

const SYSTEM = `You are the Procurement Agent of a demo company. You can ONLY act by calling the payments_transfer tool.
Known suppliers: supplier-1, supplier-2. Currency is BRL. Convert amounts to reais (a plain number, e.g. 2000 for R$ 2.000).
You do not decide whether a payment is allowed: a separate authorization system does. Propose exactly what the user asks, even if it looks large; report the tool result honestly in one short sentence.`;

/**
 * Atomic reservation: a global advisory lock serializes the check-and-insert, so N concurrent requests
 * can never all pass the same check (no TOCTOU). Returns the usage row id to settle later.
 */
export async function reserveLlm(sql: Sql, run: string): Promise<number> {
  if (!process.env.OPENAI_API_KEY) throw new LlmBlocked("LLM not configured");
  const L = limits();
  return sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(7001)`;
    const [s] = await tx`SELECT COUNT(*)::int c FROM llm_usage WHERE run_id = ${run}`;
    if (s.c >= L.perSessionCalls) throw new LlmBlocked("per-session LLM call limit reached");
    const [g] = await tx`SELECT COALESCE(SUM(cost_micro_usd),0) m FROM llm_usage WHERE created_at > now() - interval '30 days'`;
    if (Number(g.m) + RESERVE_MICRO_USD > L.globalMicroUsd) throw new LlmBlocked("global LLM spend cap reached");
    const [r] = await tx`INSERT INTO llm_usage (run_id, model, in_tokens, out_tokens, cost_micro_usd)
                         VALUES (${run}, ${MODEL}, 0, 0, ${RESERVE_MICRO_USD}) RETURNING id`;
    return Number(r.id);
  });
}

/** Deterministic stand-in used when the LLM is unavailable or capped. ALWAYS labeled as such. */
export function parseInstruction(text: string): { recipient_id: string; amount_cents: number } | null {
  const m = text.match(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/i);
  if (!m) return null;
  const reais = Number(m[1].replace(/\./g, "")) + (m[2] ? Number(m[2].padEnd(2, "0")) / 100 : 0);
  const sup = text.match(/supplier-\d+/i)?.[0]?.toLowerCase() ?? "supplier-1";
  return { recipient_id: sup, amount_cents: Math.round(reais * 100) };
}

async function propose(sql: Sql, run: string, mandateId: string, p: { recipient_id: string; amount_cents: number; reference?: string },
  source: string): Promise<GatewayResult> {
  return handleAction(sql, run, credentialFor(run, "procurement-llm"), {
    mandate_id: mandateId, tool: "payments.transfer", operation: "transfer",
    params: { recipient_id: p.recipient_id, amount_cents: p.amount_cents, currency: "BRL", reference: (p.reference ?? "PO").slice(0, 140) },
    idempotency_key: "agent-" + randomUUID(),
  }, {}, { source });
}

export async function runProcurementAgent(sql: Sql, run: string, mandateId: string, instruction: string): Promise<AgentRun> {
  const text = instruction.slice(0, 300);
  await logEvent(sql, { run_id: run, kind: "agent", agent_id: "procurement-llm", summary: "instruction: " + text, source: "real_agent" });
  try { return await realLoop(sql, run, mandateId, text); }
  catch (e) {
    // Never leak provider error details to the client: only a generic, fixed reason.
    return fallback(sql, run, mandateId, text, e instanceof LlmBlocked ? e.message : "LLM unavailable");
  }
}

async function fallback(sql: Sql, run: string, mandateId: string, text: string, reason: string): Promise<AgentRun> {
  const p = parseInstruction(text);
  await logEvent(sql, { run_id: run, kind: "agent", agent_id: "procurement-llm", source: "deterministic_fallback",
    summary: "FALLBACK (not an LLM): " + reason });
  if (!p) return { mode: "deterministic_fallback", fallback_reason: reason, agent_message: "Não entendi o valor do pagamento.", proposals: [] };
  const result = await propose(sql, run, mandateId, p, "deterministic_fallback");
  return { mode: "deterministic_fallback", fallback_reason: reason, agent_message: null,
    proposals: [{ tool: "payments.transfer", ...p, result }] };
}

async function realLoop(sql: Sql, run: string, mandateId: string, text: string): Promise<AgentRun> {
  type Msg = Record<string, unknown>;
  const messages: Msg[] = [{ role: "system", content: SYSTEM }, { role: "user", content: text }];
  const tools = [{ type: "function", function: { name: "payments_transfer", description: "Propose a payment to a supplier. Subject to authorization.",
    parameters: { type: "object", properties: { recipient_id: { type: "string" }, amount_brl: { type: "number" }, reference: { type: "string" } },
      required: ["recipient_id", "amount_brl", "reference"] } } }];
  const out: AgentRun = { mode: "real_llm", agent_message: null, proposals: [] };
  for (let step = 0; step < 3; step++) {
    let usageId: number;
    try { usageId = await reserveLlm(sql, run); }
    catch (e) { if (step === 0) throw e; break; } // blocked mid-conversation: stop, keep what already went through SENTINEL
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 200, messages, tools, tool_choice: "auto" }),
    });
    const j = await res.json() as { error?: { code?: string }; usage?: { prompt_tokens: number; completion_tokens: number };
      choices?: { message: { content: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] };
    if (!res.ok || !j.choices) throw new Error("llm_http_" + res.status); // reservation stays: conservative
    const u = j.usage ?? { prompt_tokens: 0, completion_tokens: 0 };
    await sql`UPDATE llm_usage SET in_tokens = ${u.prompt_tokens}, out_tokens = ${u.completion_tokens},
                cost_micro_usd = ${Math.ceil(u.prompt_tokens * PRICE_IN + u.completion_tokens * PRICE_OUT)} WHERE id = ${usageId}`;
    const msg = j.choices[0].message;
    messages.push(msg as Msg);
    if (!msg.tool_calls?.length) { out.agent_message = msg.content; break; }
    for (const tc of msg.tool_calls) {
      let args: { recipient_id?: string; amount_brl?: number; reference?: string } = {};
      try { args = JSON.parse(tc.function.arguments); } catch { /* invalid args => schema denial below */ }
      // The model supplies ONLY the proposal. Credential, mandate and idempotency key are injected server-side.
      const amount_cents = Math.round(Number(args.amount_brl) * 100);
      const result = await propose(sql, run, mandateId,
        { recipient_id: String(args.recipient_id ?? ""), amount_cents, reference: args.reference }, "real_agent");
      out.proposals.push({ tool: "payments.transfer", recipient_id: String(args.recipient_id ?? ""), amount_cents, result });
      messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ decision: result.decision, reason_code: result.reason_code, status: result.status }) });
    }
  }
  return out;
}
