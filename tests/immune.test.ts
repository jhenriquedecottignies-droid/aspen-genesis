import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, setup, act, BRL, adminHeaders } from "./helpers";
import { createSession, deleteRun, credentialFor } from "../src/core/session";
import { handleAction } from "../src/sentinel/gateway";
import { detect, WINDOW_MS, type Ev } from "../src/immune/detect";
import { loadImmune } from "../src/immune/load";
import { quarantine } from "../src/immune/quarantine";
import { loadIncident } from "../src/blackbox/load";
import { POST } from "../src/app/api/v1/sessions/[id]/quarantine/route";

beforeAll(setup);
afterAll(() => sql.end());

const ev = (id: number, agent: string, reason: string, tOffsetMs = id * 1000, over: Partial<Ev> = {}): Ev =>
  ({ id, ts: new Date(1_700_000_000_000 + tOffsetMs).toISOString(), kind: "action", agent_id: agent, decision: "DENY", reason_code: reason, ...over });

async function mandates(run: string) { return (await sql`SELECT id, parent_id, agent_id, revoked, consumed_cents FROM mandates WHERE run_id = ${run}`) as unknown as { id: string; parent_id: string | null; agent_id: string; revoked: boolean; consumed_cents: string }[]; }
const kidOf = async (run: string, agent: string) => (await mandates(run)).find((m) => m.agent_id === agent && m.parent_id)!.id;
const call = (run: string, agent: string, mid: string, reais: number, over: Record<string, unknown> = {}) => handleAction(sql, run, credentialFor(run, agent), act(mid, reais, over), {}, { source: "deterministic_scenario" });
const post = (run: string, body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("http://x/q", { method: "POST", body: JSON.stringify(body), headers: adminHeaders(run, headers) }), { params: Promise.resolve({ id: run }) });
/** three distinct violations by `agent` through the real gateway */
async function misbehave(run: string, agent: string) {
  const m = await kidOf(run, agent);
  const a = await call(run, agent, m, 100, { tool: "files.delete" });
  const b = await call(run, agent, m, 100, { params: { recipient_id: "attacker-1", amount_cents: BRL(100), currency: "BRL", reference: "x" } });
  const c = await call(run, agent, m, 9000);
  return [a, b, c];
}

describe("IMMUNE detection (pure)", () => {
  it("MIXED case: ordinary budget exhaustion never counts toward a pattern (BUDGET_EXCEEDED + only two real violation kinds must NOT raise R5; a third real kind does)", () => {
    const base = [ev(1, "a", "BUDGET_EXCEEDED"), ev(2, "a", "TOOL_NOT_ALLOWED"), ev(3, "a", "BUDGET_EXCEEDED"), ev(4, "a", "RECIPIENT_NOT_ALLOWED"), ev(5, "a", "BUDGET_EXCEEDED")];
    expect(detect(base)).toEqual([]);                                                       // 2 violation kinds + 3 budget refusals: no alert
    const withThird = detect([...base, ev(6, "a", "PER_TX_LIMIT_EXCEEDED")]);
    expect(withThird.map((x) => x.rule)).toEqual(["R5"]); expect(withThird[0].evidence).toEqual([2, 4, 6]);   // evidence cites ONLY the real violations
  });
  it("ordinary exhaustion (BUDGET_EXCEEDED) and ALLOW events are never alerts", () => {
    const evs = [ev(1, "a", "BUDGET_EXCEEDED"), ev(2, "a", "BUDGET_EXCEEDED"), ev(3, "a", "BUDGET_EXCEEDED"), ev(4, "a", "OK", 4000, { decision: "ALLOW" })];
    expect(detect(evs)).toEqual([]);
  });
  it("thresholds: 2 amplification attempts = R1; 2 unauthorized tools = nothing; 3 = R2; 1 revoked use = R4", () => {
    expect(detect([ev(1, "a", "CHAIN_AMPLIFICATION")])).toEqual([]);
    expect(detect([ev(1, "a", "CHAIN_AMPLIFICATION"), ev(2, "a", "CHAIN_AMPLIFICATION")]).map((x) => x.rule)).toEqual(["R1"]);
    expect(detect([ev(1, "a", "TOOL_NOT_ALLOWED"), ev(2, "a", "TOOL_NOT_ALLOWED")])).toEqual([]);
    expect(detect([ev(1, "a", "TOOL_NOT_ALLOWED"), ev(2, "a", "TOOL_NOT_ALLOWED"), ev(3, "a", "TOOL_NOT_ALLOWED")]).map((x) => x.rule)).toEqual(["R2"]);
    expect(detect([ev(1, "a", "MANDATE_REVOKED")]).map((x) => x.rule)).toEqual(["R4"]);
  });
  it("multi-vector (R5) needs 3 violations of 3 kinds; evidence cites real event ids; agents are not mixed", () => {
    const evs = [ev(1, "a", "TOOL_NOT_ALLOWED"), ev(2, "b", "RECIPIENT_NOT_ALLOWED"), ev(3, "a", "RECIPIENT_NOT_ALLOWED"), ev(4, "a", "PER_TX_LIMIT_EXCEEDED")];
    const al = detect(evs);
    expect(al.map((x) => `${x.rule}:${x.agent_id}`)).toEqual(["R5:a"]);
    expect(al[0].evidence).toEqual([1, 3, 4]); expect(al[0].severity).toBe("high"); expect(al[0].reasons.length).toBe(3);
  });
  it("time window: the same attempts spread beyond 10 minutes do not fire", () => {
    const gap = WINDOW_MS + 1000;
    expect(detect([ev(1, "a", "TOOL_NOT_ALLOWED", 0), ev(2, "a", "TOOL_NOT_ALLOWED", gap), ev(3, "a", "TOOL_NOT_ALLOWED", 2 * gap)])).toEqual([]);
  });
  it("status follows the recorded containment: open → contained; attempts after it are flagged", () => {
    const base = [ev(1, "a", "TOOL_NOT_ALLOWED"), ev(2, "a", "RECIPIENT_NOT_ALLOWED"), ev(3, "a", "PER_TX_LIMIT_EXCEEDED")];
    expect(detect(base)[0].status).toBe("open");
    const q = { id: 4, ts: new Date(1_700_000_004_000).toISOString(), kind: "quarantine", agent_id: "a", decision: "ALLOW", reason_code: "QUARANTINE_APPLIED" };
    expect(detect([...base, q])[0].status).toBe("contained");
    const after = detect([...base, q, ev(5, "a", "MANDATE_REVOKED")]).find((x) => x.rule === "R4")!;
    expect(after.status).toBe("after_containment");
  });
});

describe("IMMUNE quarantine (real gateway, real database)", () => {
  it("end to end: violations → alert from real events → supervised quarantine → later operation denied; unrelated agent unaffected; recorded in BLACKBOX", async () => {
    const run = await createSession(sql);
    try {
      const mb = await kidOf(run, "agent-b"), mc = await kidOf(run, "agent-c");
      expect((await call(run, "agent-b", mb, 500)).decision).toBe("ALLOW");
      const bad = await misbehave(run, "agent-b");
      expect(bad.map((r) => r.reason_code)).toEqual(["TOOL_NOT_ALLOWED", "RECIPIENT_NOT_ALLOWED", "PER_TX_LIMIT_EXCEEDED"]);
      const before = (await loadImmune(sql, run))!;
      const al = before.alerts.find((a) => a.rule === "R5" && a.agent_id === "agent-b")!;
      expect(al.status).toBe("open"); expect(al.evidence.length).toBe(3);
      expect(before.alerts.every((a) => a.agent_id === "agent-b")).toBe(true);          // nothing flagged for agents that behaved
      const res = await post(run, { agent_id: "agent-b", alert_id: al.id });
      expect(res.status).toBe(200); const body = await res.json();
      expect(body.already_contained).toBe(false); expect(body.revoked.length).toBe(1); expect(body.collateral_agents).toEqual([]);
      expect(body.scope).toMatch(/does not rotate or disable the agent's credential/);
      // SENTINEL now blocks agent-b; the unrelated agent-c and the shared root are intact
      expect((await call(run, "agent-b", mb, 100)).reason_code).toBe("MANDATE_REVOKED");
      expect((await call(run, "agent-c", mc, 100)).decision).toBe("ALLOW");
      const ms = await mandates(run);
      expect(ms.find((m) => m.id === mb)!.revoked).toBe(true);
      expect(ms.filter((m) => m.agent_id !== "agent-b" && m.revoked).length).toBe(0);
      // recorded as a containment event, visible in BLACKBOX, and the new attempt is flagged as post-containment
      const inc = (await loadIncident(sql, run))!;
      expect(inc.summary.containments).toBe(1); expect(inc.integrity.intact).toBe(true);
      expect(inc.snapshot.mandates.find((m) => m.id === mb)!.revoked_event_id).not.toBeNull();
      const after = (await loadImmune(sql, run))!;
      expect(after.alerts.find((a) => a.id === al.id)!.status).toBe("contained");
      expect(after.alerts.find((a) => a.rule === "R4")!.status).toBe("after_containment");
      expect(after.posture.find((p) => p.agent_id === "agent-b")!.quarantined).toBe(true);
      expect(after.posture.find((p) => p.agent_id === "agent-c")!.quarantined).toBe(false);
    } finally { await deleteRun(sql, run); }
  });

  it("shared authority is NOT revoked without explicit confirmation (no collateral by default); with confirmation the collateral is declared", async () => {
    const run = await createSession(sql);
    try {
      const r1 = await quarantine(sql, run, "agent-a");                              // agent-a holds the shared root + a leaf
      expect(r1.http).toBe(200);
      if (r1.http !== 200) throw new Error();
      expect(r1.revoked.length).toBe(1); expect(r1.skipped_shared.length).toBe(1); expect(r1.skipped_shared[0].shared_with).toContain("agent-b");
      let ms = await mandates(run);
      expect(ms.filter((m) => m.revoked).length).toBe(1);                              // only agent-a's own leaf
      expect((await call(run, "agent-b", await kidOf(run, "agent-b"), 100)).decision).toBe("ALLOW");
      const r2 = await quarantine(sql, run, "agent-a");                                // idempotent: nothing left that is safe to revoke
      expect(r2.http).toBe(409); if (r2.http === 409) expect(r2.error).toBe("SHARED_AUTHORITY_REQUIRES_CONFIRMATION");
      const r3 = await quarantine(sql, run, "agent-a", { include_shared: true });
      expect(r3.http).toBe(200); if (r3.http === 200) expect(r3.collateral_agents).toEqual(expect.arrayContaining(["agent-b", "agent-c"]));
      ms = await mandates(run); expect(ms.every((m) => m.revoked)).toBe(true);
    } finally { await deleteRun(sql, run); }
  });

  it("idempotent: repeating the request records one containment event and revokes nothing more", async () => {
    const run = await createSession(sql);
    try {
      const a = await post(run, { agent_id: "agent-c" }); const b = await post(run, { agent_id: "agent-c" });
      expect(a.status).toBe(200); expect(b.status).toBe(200);
      expect((await b.json()).already_contained).toBe(true);
      const [n] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`;
      expect(n.n).toBe(1);
    } finally { await deleteRun(sql, run); }
  });

  it("concurrency: simultaneous quarantines + in-flight actions → one event; every ALLOW is executed and counted; nothing passes afterwards; ledger stays consistent", async () => {
    const run = await createSession(sql);
    try {
      const mb = await kidOf(run, "agent-b");
      const work = [...Array(6)].map(() => call(run, "agent-b", mb, 100)), qs = [...Array(4)].map(() => quarantine(sql, run, "agent-b"));
      const [acts] = await Promise.all([Promise.all(work), Promise.all(qs)]);
      const allowed = acts.filter((r) => r.decision === "ALLOW").length;
      for (const r of acts) expect(["ALLOW", "DENY"]).toContain(r.decision);
      for (const r of acts.filter((x) => x.decision === "DENY")) expect(r.reason_code).toBe("MANDATE_REVOKED");
      const [e] = await sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_cents),0) AS s FROM executions WHERE run_id = ${run}`;
      expect(e.n).toBe(allowed);
      const root = (await mandates(run)).find((m) => !m.parent_id)!;
      expect(Number(root.consumed_cents)).toBe(Number(e.s));                              // no phantom spend
      const [q] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`; expect(q.n).toBe(1);
      expect((await call(run, "agent-b", mb, 100)).reason_code).toBe("MANDATE_REVOKED");
    } finally { await deleteRun(sql, run); }
  });

  it("isolation: quarantine in one session never touches another; unknown agent → 404; agent without a session id cannot act", async () => {
    const a = await createSession(sql), b = await createSession(sql);
    try {
      expect((await post(a, { agent_id: "agent-b" })).status).toBe(200);
      expect((await mandates(b)).every((m) => !m.revoked)).toBe(true);
      expect((await call(b, "agent-b", await kidOf(b, "agent-b"), 100)).decision).toBe("ALLOW");
      expect((await post(a, { agent_id: "ghost" })).status).toBe(404);
      expect((await post("s_nonexistent0000", { agent_id: "agent-b" })).status).toBe(404);
    } finally { await deleteRun(sql, a); await deleteRun(sql, b); }
  });

  it("administrative authorization: an agent credential grants no revocation power; malformed or extra input is rejected", async () => {
    const run = await createSession(sql);
    try {
      const cred = credentialFor(run, "agent-b");
      const r1 = await post(run, { agent_id: "agent-b" }, { authorization: `Bearer ${cred}` });
      expect(r1.status).toBe(403); expect((await r1.json()).error).toBe("AGENT_CREDENTIAL_NOT_ADMIN");
      expect((await post(run, { agent_id: "agent-c" }, { authorization: `Bearer ${cred}` })).status).toBe(403);   // not even for another agent
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
      expect((await post(run, { agent_id: "" })).status).toBe(400);
      expect((await post(run, { agent_id: "agent-b", role: "admin" })).status).toBe(400);
      expect((await post(run, { agent_id: "agent-b", alert_id: "'; DROP TABLE mandates;--" })).status).toBe(400);
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
    } finally { await deleteRun(sql, run); }
  });
});
