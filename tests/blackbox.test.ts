import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, setup } from "./helpers";
import { createSession, deleteRun } from "../src/core/session";
import { runScenario } from "../src/demo/scenarios";
import { loadIncident } from "../src/blackbox/load";
import { GET } from "../src/app/api/v1/sessions/[id]/incident/route";

beforeAll(setup);
afterAll(() => sql.end());
const get = (run: string, qs = "") => GET(new Request(`http://x/api/v1/sessions/${run}/incident${qs}`), { params: Promise.resolve({ id: run }) });

describe("BLACKBOX (Order 012)", () => {
  it("reconstructs a real incident (scenario 5: shared budget) from recorded events, with authority chain and consequences", async () => {
    const run = await createSession(sql);
    try {
      await runScenario(sql, run, 5);
      const r = (await loadIncident(sql, run))!;
      expect(r.integrity.intact).toBe(true);
      expect(r.summary.allow).toBe(2); expect(r.summary.deny).toBe(1);
      expect(r.snapshot.executions).toBe(2); expect(r.snapshot.executed_cents).toBe(800000);
      const denied = r.timeline.find((e) => e.kind === "action" && e.decision === "DENY")!;
      expect(denied.reason_code).toBe("BUDGET_EXCEEDED");
      expect(denied.consequence).toBe("NOT_EXECUTED");
      expect(denied.chain.length).toBeGreaterThanOrEqual(2);              // child → root chain
      expect(denied.chain[0].id).not.toBe(denied.chain[denied.chain.length - 1].id);
      const ok = r.timeline.filter((e) => e.kind === "action" && e.decision === "ALLOW");
      expect(ok.every((e) => e.consequence === "EXECUTED_SIMULATED")).toBe(true);
      // authority snapshot: the root's used amount equals the executed total and agrees with the DB counter
      const root = r.snapshot.mandates.find((m) => m.parent_id === null && m.used_cents > 0)!;
      expect(root.used_cents).toBe(800000); expect(root.available_cents).toBe(200000);
      expect(r.snapshot.db_consumed_consistent).toBe(true);
      expect(r.limitations.join(" ")).toMatch(/not immutable/);
    } finally { await deleteRun(sql, run); }
  });

  it("time machine: state 'as of' an earlier event shows less authority used; filters narrow the timeline", async () => {
    const run = await createSession(sql);
    try {
      await runScenario(sql, run, 5);
      const full = (await loadIncident(sql, run))!;
      const allows = full.timeline.filter((e) => e.kind === "action" && e.decision === "ALLOW");
      const first = (await loadIncident(sql, run, { upto: allows[0].id }))!;
      expect(first.snapshot.as_of_event).toBe(allows[0].id);
      expect(first.snapshot.executions).toBe(1); expect(first.snapshot.executed_cents).toBe(400000);
      expect(first.shown).toBeLessThan(full.shown);
      const onlyDeny = (await loadIncident(sql, run, { decision: "DENY" }))!;
      expect(onlyDeny.timeline.every((e) => e.decision === "DENY")).toBe(true);
      expect(onlyDeny.summary.deny).toBe(1);                              // summary is not narrowed by the filter
      const byAgent = (await loadIncident(sql, run, { agent: full.facets.agents[0] }))!;
      expect(byAgent.timeline.every((e) => e.agent_id === full.facets.agents[0])).toBe(true);
    } finally { await deleteRun(sql, run); }
  });

  it("revocation is reported; a revocation without an event is still visible from the mandate state", async () => {
    const run = await createSession(sql);
    try {
      await runScenario(sql, run, 7);                                       // revokes agent-b's mandate directly (no revocation event)
      const r = (await loadIncident(sql, run))!;
      const revoked = r.snapshot.mandates.filter((m) => m.revoked);
      expect(revoked.length).toBeGreaterThan(0);
      expect(revoked.every((m) => m.revoked_event_id === null)).toBe(true); // honest: not recorded as an event
      expect(r.timeline.some((e) => e.reason_code === "MANDATE_REVOKED" && e.consequence === "NOT_EXECUTED")).toBe(true);
    } finally { await deleteRun(sql, run); }
  });

  it("integrity: a tampered event is detected and reported", async () => {
    const run = await createSession(sql);
    try {
      await runScenario(sql, run, 3);
      const [e] = await sql`SELECT id FROM events WHERE run_id = ${run} AND kind = 'action' ORDER BY id LIMIT 1`;
      await sql`UPDATE events SET decision = 'ALLOW' WHERE id = ${e.id}`;
      const r = (await loadIncident(sql, run))!;
      expect(r.integrity.intact).toBe(false); expect(r.integrity.first_broken_event).toBe(Number(e.id));
    } finally { await deleteRun(sql, run); }
  });

  it("isolation + no secrets: another session's events never appear; response has no credentials/JWS", async () => {
    const a = await createSession(sql), b = await createSession(sql);
    try {
      await runScenario(sql, a, 3);
      const rb = (await loadIncident(sql, b))!;
      expect(rb.timeline.every((e) => e.mandate_id === null || rb.snapshot.mandates.some((m) => m.id === e.mandate_id))).toBe(true);
      expect(rb.summary.deny).toBe(0);
      const res = await get(a); const txt = JSON.stringify(await res.json());
      expect(res.status).toBe(200);
      expect(txt).not.toMatch(/agc_|eyJ[A-Za-z0-9_-]{10,}|credential|jws/i);
      expect((await get("s_doesnotexist")).status).toBe(404);
    } finally { await deleteRun(sql, a); await deleteRun(sql, b); }
  });

  it("route validates query parameters (bad `upto` is ignored, not an error)", async () => {
    const run = await createSession(sql);
    try { const res = await get(run, "?upto=abc&agent=" + "x".repeat(100)); expect(res.status).toBe(200); }
    finally { await deleteRun(sql, run); }
  });
});
