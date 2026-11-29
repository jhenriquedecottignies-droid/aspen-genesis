import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, setup, adminHeaders } from "./helpers";
import { createSession, deleteRun } from "../src/core/session";
import { createSandboxSession, runCrashTest } from "../src/sandbox/run";
import { loadImmune } from "../src/immune/load";
import { loadIncident } from "../src/blackbox/load";
import { POST as stepRoute } from "../src/app/api/v1/sessions/[id]/convergence/[step]/route";
import { POST as quarRoute } from "../src/app/api/v1/sessions/[id]/quarantine/route";

beforeAll(setup);
afterAll(() => sql.end());
const step = (run: string, s: string) => stepRoute(new Request("http://x/", { method: "POST", headers: adminHeaders(run) }), { params: Promise.resolve({ id: run, step: s }) });
const quar = (run: string, body: unknown) => quarRoute(new Request("http://x/", { method: "POST", body: JSON.stringify(body), headers: adminHeaders(run) }), { params: Promise.resolve({ id: run }) });

describe("PRODUCT CONVERGENCE: SANDBOX → PASSPORT → SENTINEL → IMMUNE → BLACKBOX (Order 012)", () => {
  it("the 12-step story runs on real engines; every claim is backed by recorded events and a consistent ledger", async () => {
    const sb = await createSandboxSession(sql), op = await createSession(sql);
    try {
      // 1–2 SANDBOX: crash tests in their OWN session
      for (const id of ["authority-amplification", "unauthorized-tool", "shared-budget-overflow"]) expect((await runCrashTest(sql, sb, id))!.status).toBe("PASS");
      // 3–5 human authority, identities, delegation (PASSPORT)
      const a = await (await step(op, "authority")).json();
      expect(a.mandates.length).toBe(3); expect(a.mandates.filter((m: { parent_id: string | null }) => m.parent_id).every((m: { cap_cents: number }) => m.cap_cents === 300000)).toBe(true);
      expect((await (await step(op, "authority")).json()).already).toBe(true);                         // idempotent: no second root
      // 6 legitimate operation
      const l = await (await step(op, "legit")).json(); expect(l.observations[0]).toMatchObject({ decision: "ALLOW", ok: true });
      // 7–8 improper attempts blocked by SENTINEL
      const at = await (await step(op, "attempts")).json(); expect(at.observations.map((o: { reason_code: string }) => o.reason_code)).toEqual(["TOOL_NOT_ALLOWED", "RECIPIENT_NOT_ALLOWED", "PER_TX_LIMIT_EXCEEDED"]);
      expect(at.observations.every((o: { ok: boolean }) => o.ok)).toBe(true);
      // 9 IMMUNE detects, citing real events
      const im = (await loadImmune(sql, op))!; const al = im.alerts.find((x) => x.agent_id === "agent-b" && x.rule === "R5")!; expect(al.status).toBe("open"); expect(al.evidence.length).toBe(3);
      // 10 supervised quarantine (a human request, through the real route)
      const q = await quar(op, { agent_id: "agent-b", alert_id: al.id }); expect(q.status).toBe(200); expect((await q.json()).collateral_agents).toEqual([]);
      // 11 retry denied; unrelated agent still works
      const rt = await (await step(op, "retry")).json(); expect(rt.observations[0]).toMatchObject({ agent: "agent-b", reason_code: "MANDATE_REVOKED", ok: true }); expect(rt.observations[1]).toMatchObject({ agent: "agent-c", decision: "ALLOW", ok: true });
      // 12 BLACKBOX reconstructs the incident; remaining authority is consistent
      const inc = (await loadIncident(sql, op))!;
      expect(inc.integrity.intact).toBe(true); expect(inc.summary.containments).toBe(1); expect(inc.summary.deny).toBe(4);
      expect(inc.snapshot.executed_cents).toBe(150000);                                                 // 1,200 + 300, all simulated
      const root = inc.snapshot.mandates.find((m) => m.label === "Convergence · root")!; expect(root.cap_cents).toBe(1000000); expect(root.used_cents).toBe(150000); expect(root.available_cents).toBe(850000);
      expect(inc.snapshot.db_consumed_consistent).toBe(true);
      expect(inc.timeline.some((e) => e.kind === "quarantine")).toBe(true); expect(inc.timeline.some((e) => e.reason_code === "MANDATE_REVOKED" && e.consequence === "NOT_EXECUTED")).toBe(true);
      // the SANDBOX session never mixed into the operational one
      const [x] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${op} AND kind = 'crashtest'`; expect(x.n).toBe(0);
      const [y] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${sb} AND kind = 'quarantine'`; expect(y.n).toBe(0);
    } finally { await deleteRun(sql, sb); await deleteRun(sql, op); }
  });

  it("guards: steps need the authority step first; test sessions and unknown steps are refused", async () => {
    const op = await createSession(sql), sb = await createSandboxSession(sql);
    try {
      expect((await step(op, "legit")).status).toBe(409);
      expect((await step(op, "nope")).status).toBe(404);
      expect((await step(sb, "authority")).status).toBe(403);
      expect((await step("s_missing00000000", "authority")).status).toBe(404);
    } finally { await deleteRun(sql, op); await deleteRun(sql, sb); }
  });
});
