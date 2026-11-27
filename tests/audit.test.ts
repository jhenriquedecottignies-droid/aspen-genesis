import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { sql, setup, BRL } from "./helpers";
import { createSession, credentialFor } from "../src/core/session";
import { handleAction } from "../src/sentinel/gateway";
import { revokeMandate } from "../src/passport/mandates";
import { runProcurementAgent, RESERVE_MICRO_USD } from "../src/agents/procurement";
import { cleanupExpired } from "../src/core/cleanup";
import { hit } from "../src/core/ratelimit";
import { verifyChain } from "../src/core/events";
import { runScenario } from "../src/demo/scenarios";

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "postgres://postgres:aspen_local@127.0.0.1:54329/aspen";
beforeAll(setup);
afterAll(() => sql.end());

const mand = async (run: string, who: string) => (await sql`SELECT id FROM mandates WHERE run_id = ${run} AND label = ${"Session · " + who}`)[0].id as string;
const exSum = async (run: string) => Number((await sql`SELECT COALESCE(SUM(amount_cents),0) s FROM executions WHERE run_id = ${run}`)[0].s);
const body = (m: string, cents: number, key: string, over: Record<string, unknown> = {}) => ({
  mandate_id: m, tool: "payments.transfer", operation: "transfer",
  params: { recipient_id: "supplier-1", amount_cents: cents, currency: "BRL", reference: "audit" }, idempotency_key: key, ...over });

describe("AUDIT: revocation × execution race", () => {
  it("no deadlock, no overspend, and nothing is allowed after the revoke commits", async () => {
    for (let round = 0; round < 3; round++) {
      const run = await createSession(sql, null);
      const root = (await sql`SELECT id FROM mandates WHERE run_id = ${run} AND label = 'Session · root'`)[0].id as string;
      const m = await mand(run, "agent-a"); const cred = credentialFor(run, "agent-a");
      let revokedAt = Infinity;
      const acts = Array.from({ length: 40 }, (_, i) => (async () => {
        if (i === 12) { await revokeMandate(sql, root); revokedAt = Date.now(); return null; }
        const startedAt = Date.now();
        const r = await handleAction(sql, run, cred, body(m, 100, `race-${round}-${i}-xxxxxxxx`));
        return { r, startedAt };
      })());
      const out = (await Promise.all(acts)).filter(Boolean) as { r: { decision: string; reason_code: string }; startedAt: number }[];
      expect(out.some((o) => o.r.reason_code === "GATEWAY_ERROR")).toBe(false);            // no deadlock/timeouts
      expect(out.filter((o) => o.startedAt > revokedAt).every((o) => o.r.reason_code === "MANDATE_REVOKED")).toBe(true);
      const allowed = out.filter((o) => o.r.decision === "ALLOW").length;
      expect(await exSum(run)).toBe(allowed * 100);                                          // ledger == executions
      const [r0] = await sql`SELECT consumed_cents FROM mandates WHERE id = ${root}`;
      expect(Number(r0.consumed_cents)).toBe(allowed * 100);
      // after revoke: definitely denied
      expect((await handleAction(sql, run, cred, body(m, 100, `after-${round}-xxxxxxxx`))).reason_code).toBe("MANDATE_REVOKED");
    }
  });
});

describe("AUDIT: credentials, bypass attempts, input hardening", () => {
  it("a stored credential HASH is not a usable credential; credentials differ per session; deleted session ⇒ invalid", async () => {
    const a = await createSession(sql, null), b = await createSession(sql, null);
    expect(credentialFor(a, "agent-a")).not.toBe(credentialFor(b, "agent-a"));
    const [row] = await sql`SELECT credential_hash FROM agents WHERE run_id = ${a} AND id = 'agent-a'`;
    const m = await mand(a, "agent-a");
    expect((await handleAction(sql, a, row.credential_hash, body(m, 100, "hash-as-cred-xxxx"))).reason_code).toBe("AUTH_INVALID");
    expect((await handleAction(sql, b, credentialFor(a, "agent-a"), body(m, 100, "xsession-xxxxxxxx"))).reason_code).toBe("AUTH_INVALID");
    await sql`UPDATE runs SET created_at = now() - interval '30 hours' WHERE id = ${a}`;
    await cleanupExpired(sql);
    expect((await handleAction(sql, a, credentialFor(a, "agent-a"), body(m, 100, "after-delete-xxxx"))).reason_code).toBe("AUTH_INVALID");
  });
  it("malformed / hostile inputs never execute", async () => {
    const run = await createSession(sql, null); const m = await mand(run, "agent-a"); const c = credentialFor(run, "agent-a");
    const bad: unknown[] = [
      body(m, 0, "k-zero-xxxxxxxx"), body(m, -500, "k-neg-xxxxxxxxx"), body(m, 1.5, "k-frac-xxxxxxxx"),
      body(m, 1e21, "k-huge-xxxxxxxx"), body(m, NaN, "k-nan-xxxxxxxxx"),
      { ...body(m, 100, "k-str-xxxxxxxxx"), params: { recipient_id: "supplier-1", amount_cents: "100", currency: "BRL", reference: "x" } },
      JSON.parse('{"__proto__":{"admin":true},"mandate_id":"' + m + '"}'),
      body(m, 100, "k-cur-xxxxxxxxx", { params: { recipient_id: "supplier-1", amount_cents: 100, currency: "USD", reference: "x" } }),
      null, [], "string",
    ];
    for (const b of bad) expect((await handleAction(sql, run, c, b)).reason_code).toBe("SCHEMA_INVALID");
    expect((await handleAction(sql, run, c, body(m, 100, "k-tool-xxxxxxxxx", { tool: "payments.transfer " }))).reason_code).toBe("TOOL_NOT_ALLOWED");
    const up = body(m, 100, "k-upper-xxxxxxxx"); up.params.recipient_id = "SUPPLIER-1";
    expect((await handleAction(sql, run, c, up)).reason_code).toBe("RECIPIENT_NOT_ALLOWED");
    const sqli = body(m, 100, "k-sqli-xxxxxxxxx"); sqli.params.reference = "'; DROP TABLE mandates; --";
    expect((await handleAction(sql, run, c, sqli)).decision).toBe("ALLOW"); // stored as data; tables intact
    expect((await sql`SELECT count(*)::int c FROM mandates`)[0].c).toBeGreaterThan(0);
    expect(await exSum(run)).toBe(100);
  });
  it("the agent endpoint cannot be pointed at another mandate (mandate chosen server-side)", async () => {
    const { POST } = await import("../src/app/api/v1/sessions/[id]/agent/route");
    const run = await createSession(sql, null); const other = await createSession(sql, null);
    const foreign = await mand(other, "agent-a");
    const saved = process.env.OPENAI_API_KEY; delete process.env.OPENAI_API_KEY;
    try {
      const res = await POST(new Request("http://x/", { method: "POST", headers: { "x-forwarded-for": "7.7.7." + Math.floor(Math.random() * 250) },
        body: JSON.stringify({ instruction: "Pague R$ 100 ao supplier-1", mandate_id: foreign }) }), { params: Promise.resolve({ id: run }) });
      expect(res.status).toBe(200);
      expect(await exSum(other)).toBe(0);
    } finally { if (saved) process.env.OPENAI_API_KEY = saved; }
  });
  it("oversized body is rejected before parsing", async () => {
    const { POST } = await import("../src/app/api/v1/actions/route");
    const res = await POST(new Request("http://x/", { method: "POST", headers: { "x-aspen-session": "s_x", authorization: "Bearer x", "x-forwarded-for": "6.6.6.6" }, body: "{" + "\"a\":1,".repeat(2000) + "\"b\":1}" }));
    expect(res.status).toBe(400);
  });
});

describe("AUDIT: concurrency of limits, idempotency, trail", () => {
  it("10 concurrent requests with the SAME idempotency key ⇒ exactly one execution", async () => {
    const run = await createSession(sql, null); const m = await mand(run, "agent-a"); const c = credentialFor(run, "agent-a");
    const rs = await Promise.all(Array.from({ length: 10 }, () => handleAction(sql, run, c, body(m, 700, "same-key-12345678"))));
    expect(rs.filter((r) => r.status === "EXECUTED" && !r.replayed).length).toBe(1);
    expect(rs.filter((r) => r.replayed).length).toBe(9);
    expect(await exSum(run)).toBe(700);
  });
  it("rate limiter is atomic under concurrency (50 parallel hits, limit 10 ⇒ exactly 10 allowed)", async () => {
    const key = "conc:" + Math.random();
    const r = await Promise.all(Array.from({ length: 50 }, () => hit(sql, key, 10, 60)));
    expect(r.filter(Boolean).length).toBe(10);
  });
  it("LLM per-session cap holds under 20 concurrent requests (no check-then-act race)", async () => {
    process.env.OPENAI_API_KEY = "sk-fake-for-test"; process.env.ASPEN_LLM_SESSION_CALLS = "6";
    let calls = 0;
    vi.stubGlobal("fetch", async () => { calls++; await new Promise((r) => setTimeout(r, 250));
      return new Response(JSON.stringify({ usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: "ok", tool_calls: [] } }] }), { status: 200 }); });
    try {
      const run = await createSession(sql, null); const m = await mand(run, "procurement-llm");
      const rs = await Promise.all(Array.from({ length: 20 }, () => runProcurementAgent(sql, run, m, "oi")));
      expect(calls).toBeLessThanOrEqual(6);
      expect(rs.filter((r) => r.mode === "real_llm").length).toBeLessThanOrEqual(6);
      const [u] = await sql`SELECT count(*)::int c FROM llm_usage WHERE run_id = ${run}`; expect(u.c).toBeLessThanOrEqual(6);
    } finally { vi.unstubAllGlobals(); delete process.env.ASPEN_LLM_SESSION_CALLS; }
  });
  it("LLM GLOBAL cap holds under 20 concurrent sessions (reservation, not check-then-act)", async () => {
    process.env.OPENAI_API_KEY = "sk-fake-for-test";
    const [g] = await sql`SELECT COALESCE(SUM(cost_micro_usd),0) m FROM llm_usage WHERE created_at > now() - interval '30 days'`;
    process.env.ASPEN_LLM_GLOBAL_CAP_MICRO_USD = String(Number(g.m) + Math.floor(RESERVE_MICRO_USD * 4.5));
    let calls = 0, runs: string[] = [];
    // Deterministic barrier (independent of network latency): every provider call is held until ALL 20 sessions
    // have either reserved budget or been refused, so reservations are simultaneously outstanding.
    const decided = async () => {
      const [a] = await sql`SELECT count(DISTINCT run_id)::int c FROM llm_usage WHERE run_id = ANY(${runs})`;
      const [b] = await sql`SELECT count(DISTINCT run_id)::int c FROM events WHERE run_id = ANY(${runs}) AND source = 'deterministic_fallback'`;
      return a.c + b.c;
    };
    vi.stubGlobal("fetch", async () => { calls++; for (let i = 0; i < 600 && (await decided()) < 20; i++) await new Promise((r) => setTimeout(r, 200));
      return new Response(JSON.stringify({ usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: "ok", tool_calls: [] } }] }), { status: 200 }); });
    try {
      runs = await Promise.all(Array.from({ length: 20 }, () => createSession(sql, null)));
      const ms = await Promise.all(runs.map((run) => mand(run, "procurement-llm")));
      const rs = await Promise.all(runs.map((run, i) => runProcurementAgent(sql, run, ms[i], "oi")));
      expect(calls).toBe(4);                                          // exactly floor(4.5) reservations fit under the cap
      expect(rs.filter((r) => r.mode === "deterministic_fallback" && /global/.test(r.fallback_reason ?? "")).length).toBe(16);
    } finally { vi.unstubAllGlobals(); delete process.env.ASPEN_LLM_GLOBAL_CAP_MICRO_USD; }
  }, 900000);
  it("provider errors never reach the client (fixed generic reason, no key fragments)", async () => {
    process.env.OPENAI_API_KEY = "sk-fake-for-test";
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: { code: "invalid_api_key", message: "Incorrect API key provided: sk-fake-for-test" } }), { status: 401 }));
    try {
      const run = await createSession(sql, null);
      const r = await runProcurementAgent(sql, run, await mand(run, "procurement-llm"), "Pague R$ 10 ao supplier-1");
      expect(r.fallback_reason).toBe("LLM unavailable");
      expect(JSON.stringify(r)).not.toMatch(/sk-|invalid_api_key|Incorrect/);
    } finally { vi.unstubAllGlobals(); }
  });
  it("state API never exposes credentials, hashes, JWS or IP data", async () => {
    const { GET } = await import("../src/app/api/v1/sessions/[id]/route");
    const run = await createSession(sql, "iphash123"); await runScenario(sql, run, 1);
    const txt = JSON.stringify(await (await GET(new Request("http://x/"), { params: Promise.resolve({ id: run }) })).json());
    for (const bad of ["agc_", "credential", "jws", "eyJ", "ip_hash", "iphash123", "DATABASE", "sk-", "password"]) expect(txt).not.toContain(bad);
  });
  it("T20 decision matches consequence: ALLOW ⇔ exactly one execution; DENY/REVIEW ⇒ none", async () => {
    const run = await createSession(sql, null);
    for (let n = 1; n <= 8; n++) await runScenario(sql, run, n);
    const acts = await sql`SELECT a.id, a.decision, a.status, a.amount_cents, (SELECT count(*)::int FROM executions e WHERE e.action_id = a.id) AS ex FROM actions a WHERE a.run_id = ${run}`;
    for (const a of acts) expect(a.ex).toBe(a.decision === "ALLOW" && a.status === "EXECUTED" ? 1 : 0);
    const [m] = await sql`SELECT COALESCE(SUM(consumed_cents),0) c FROM mandates WHERE run_id = ${run} AND parent_id IS NULL`;
    expect(Number(m.c)).toBe(await exSum(run)); // ledger == executions
    expect(await verifyChain(sql, run)).toBeNull();
  });
  it("session expiry: old sessions and ALL their rows are deleted; recent ones survive", async () => {
    const old = await createSession(sql, null), fresh = await createSession(sql, null);
    await runScenario(sql, old, 5); await sql`INSERT INTO llm_usage (run_id, model, in_tokens, out_tokens, cost_micro_usd) VALUES (${old}, 'x', 1, 1, 1)`;
    await sql`UPDATE runs SET created_at = now() - interval '25 hours' WHERE id = ${old}`;
    const r = await cleanupExpired(sql);
    expect(r.runs_deleted).toBeGreaterThanOrEqual(1);
    for (const t of ["agents", "mandates", "actions", "events", "executions", "llm_usage"])
      expect(Number((await sql.unsafe(`SELECT count(*)::int c FROM ${t} WHERE run_id = $1`, [old]))[0].c), t).toBe(0);
    expect((await sql`SELECT 1 FROM runs WHERE id = ${old}`).length).toBe(0);
    expect((await sql`SELECT 1 FROM runs WHERE id = ${fresh}`).length).toBe(1);
  });
});

describe("AUDIT F6: authority-chain integrity (ancestors are verified, not trusted)", () => {
  it("raising an ANCESTOR cap in the DB, or re-parenting a mandate, is detected and denied (MANDATE_INTEGRITY)", async () => {
    const run = await createSession(sql, null); const m = await mand(run, "agent-a"); const c = credentialFor(run, "agent-a");
    const root = (await sql`SELECT id FROM mandates WHERE run_id = ${run} AND label = 'Session · root'`)[0].id as string;
    expect((await handleAction(sql, run, c, body(m, 100, "f6-ok-xxxxxxxxxx"))).decision).toBe("ALLOW");
    await sql`UPDATE mandates SET cap_cents = ${BRL(999999)} WHERE id = ${root}`;
    expect((await handleAction(sql, run, c, body(m, 100, "f6-cap-xxxxxxxxxx"))).reason_code).toBe("MANDATE_INTEGRITY");
    await sql`UPDATE mandates SET cap_cents = ${BRL(10000)} WHERE id = ${root}`;
    expect((await handleAction(sql, run, c, body(m, 100, "f6-back-xxxxxxxxx"))).decision).toBe("ALLOW"); // restored ⇒ valid again
    const other = await createSession(sql, null);
    const otherRoot = (await sql`SELECT id FROM mandates WHERE run_id = ${other} AND label = 'Session · root'`)[0].id as string;
    await sql`UPDATE mandates SET parent_id = ${otherRoot} WHERE id = ${m}`;
    expect((await handleAction(sql, run, c, body(m, 100, "f6-par-xxxxxxxxxx"))).reason_code).toBe("MANDATE_INTEGRITY");
    expect(await exSum(run)).toBe(200); expect(await exSum(other)).toBe(0);
  });
});

describe("Release candidate: schema guarantees (migration 004)", () => {
  it("the database refuses any non-simulated execution (no real payment path)", async () => {
    const run = await createSession(sql, null); const m = await mand(run, "agent-a"); const c = credentialFor(run, "agent-a");
    const r = await handleAction(sql, run, c, body(m, 100, "sim-ok-xxxxxxxxxx")); expect(r.decision).toBe("ALLOW");
    await expect(sql`UPDATE executions SET simulated = false WHERE run_id = ${run}`).rejects.toThrow();
    await expect(sql`INSERT INTO executions (id, action_id, run_id, recipient_id, amount_cents, simulated) VALUES (gen_random_uuid(), ${r.action_id!}, ${run}, 'x', 1, false)`).rejects.toThrow();
  });
  it("rollback compatibility: the previous app's cleanup (DELETE FROM actions) still works when review rows exist", async () => {
    const run = await createSession(sql, null); const m = await mand(run, "agent-a"); const c = credentialFor(run, "agent-a");
    const h = await handleAction(sql, run, c, body(m, BRL(4800), "rb-review-xxxxxxx")); expect(h.decision).toBe("REVIEW");
    const [a] = await sql`SELECT params_digest FROM actions WHERE id = ${h.action_id!}`;
    const { decideReview } = await import("../src/sentinel/review");
    await decideReview(sql, run, h.action_id!, { decision: "reject", params_digest: a.params_digest });
    expect((await sql`SELECT count(*)::int c FROM reviews WHERE run_id = ${run}`)[0].c).toBe(1);
    await sql`DELETE FROM executions WHERE run_id = ${run}`;
    await sql`DELETE FROM actions WHERE run_id = ${run}`;               // exactly what the OLD cleanup does (no knowledge of reviews)
    expect((await sql`SELECT count(*)::int c FROM reviews WHERE run_id = ${run}`)[0].c).toBe(0);
  });
});
