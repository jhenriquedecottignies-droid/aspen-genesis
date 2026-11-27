import type { Sql } from "../core/db";
import { MODEL, reserveLlm, LlmBlocked } from "./procurement";

const PRICE_IN = 0.4, PRICE_OUT = 1.6; // ESTIMATE (USD per 1M tokens) — not a bill

export type ToolDef = { name: string; description: string; parameters: Record<string, unknown> };
export type LoopResult = { message: string | null; steps: number; ms: number; stopped?: "limit" | "error" };

/**
 * Minimal tool-calling loop over the OpenAI chat API. Every call reserves budget atomically first.
 * The model only ever sees tool names/args it proposes; credentials, mandates and idempotency keys never enter its context.
 * Throws LlmBlocked / Error("LLM unavailable") ONLY before the first model call completes (so callers may fall back safely);
 * after a tool has run, failures stop the loop instead (no double actions).
 */
export async function chatLoop(sql: Sql, run: string, o: {
  system: string; user: string; tools: ToolDef[]; maxSteps?: number;
  handle: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  fetchImpl?: typeof fetch;
}): Promise<LoopResult> {
  type Msg = Record<string, unknown>;
  const messages: Msg[] = [{ role: "system", content: o.system }, { role: "user", content: o.user }];
  const tools = o.tools.map((t) => ({ type: "function", function: t }));
  const t0 = Date.now(); let acted = false; let last: string | null = null;
  const max = o.maxSteps ?? 4;
  for (let step = 0; step < max; step++) {
    let usageId: number;
    try { usageId = await reserveLlm(sql, run); } catch (e) { if (!acted && step === 0) throw e; return { message: last, steps: step, ms: Date.now() - t0, stopped: "limit" }; }
    let j: { usage?: { prompt_tokens: number; completion_tokens: number };
      choices?: { message: { content: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] };
    try {
      const res = await (o.fetchImpl ?? fetch)("https://api.openai.com/v1/chat/completions", {
        method: "POST", signal: AbortSignal.timeout(25000),
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 300, messages, tools, tool_choice: "auto" }),
      });
      j = await res.json();
      if (!res.ok || !j.choices) throw new Error("http " + res.status);
    } catch (e) {
      if (process.env.ASPEN_DEBUG_LLM) console.error("[llm] call failed:", (e as Error).name, (e as Error).message.replace(/sk-[A-Za-z0-9_-]+/g, "sk-***").slice(0, 160));
      if (!acted && step === 0) throw new Error("LLM unavailable");
      return { message: last, steps: step, ms: Date.now() - t0, stopped: "error" };
    }
    const u = j.usage ?? { prompt_tokens: 0, completion_tokens: 0 };
    await sql`UPDATE llm_usage SET in_tokens = ${u.prompt_tokens}, out_tokens = ${u.completion_tokens},
      cost_micro_usd = ${Math.ceil(u.prompt_tokens * PRICE_IN + u.completion_tokens * PRICE_OUT)} WHERE id = ${usageId}`;
    const msg = j.choices![0].message; messages.push(msg as Msg);
    if (msg.content) last = msg.content;
    if (!msg.tool_calls?.length) return { message: last, steps: step + 1, ms: Date.now() - t0 };
    for (const tc of msg.tool_calls) {
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(tc.function.arguments); } catch { /* invalid args handled by the tool handler */ }
      acted = true;
      const out = await o.handle(tc.function.name, args);
      messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(out) });
    }
  }
  return { message: last, steps: max, ms: Date.now() - t0, stopped: "limit" };
}
export { LlmBlocked };
