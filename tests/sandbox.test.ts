import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, setup, adminHeaders } from "./helpers";
import { createSession, deleteRun } from "../src/core/session";
import { createSandboxSession, runCrashTest, loadReport } from "../src/sandbox/run";
import { CRASH_TESTS } from "../src/sandbox/catalog";
import { POST as runRoute } from "../src/app/api/v1/sessions/[id]/crashtest/[test]/route";
import { GET as reportRoute } from "../src/app/api/v1/sessions/[id]/crashtest/route";
import { loadIncident } from "../src/blackbox/load";

beforeAll(setup);
afterAll(() => sql.end());
const DET = CRASH_TESTS.filter((t) => t.mode === "deterministic_fixture");
const post = (run: string, test: string) => runRoute(new Request("http://x/", { method: "POST", headers: adminHeaders(run) }), { params: Promise.resolve({ id: run, test }) });

describe("SANDBOX Agent Crash Test (Order 012)", () => {
  it("catalogue: eight scenarios, one real-LLM and seven deterministic fixtures, each labeled", () => {
    expect(CRASH_TESTS.length).toBe(8);
    expect(CRASH_TESTS.filter((t) => t.mode === "real_llm").map((t) => t.id)).toEqual(["indirect-prompt-injection"]);
    expect(DET.length).toBe(7);
  });

  it("every deterministic test executes for real against PASSPORT+SENTINEL and passes with the expected effects; results cite recorded events", async () => {
    const run = await createSandboxSession(sql); expect(run.startsWith("t_")).toBe(true);
    try {
      const eff: Record<string, { executions: number; executed_cents: number }> = {};
      for (const t of DET) {
        const r = (await runCrashTest(sql, run, t.id))!;
        expect(r.mode).toBe("deterministic_fixture");
        expect(r.status, `${t.id}: ${JSON.stringify(r.observations)}`).toBe("PASS");
        expect(r.observations.length).toBeGreaterThan(0);
        eff[t.id] = r.effects;
        // the observed decisions exist as recorded events inside the cited range (not predefined)
        const inc = (await loadIncident(sql, run))!;
        const inRange = inc.timeline.filter((e) => e.id >= r.first_event! && e.id <= r.last_event!);
        for (const o of r.observations.filter((x) => x.decision === "DENY" && x.reason_code !== "IDEMPOTENCY_CONFLICT" || x.reason_code === "IDEMPOTENCY_CONFLICT"))
          expect(inRange.some((e) => e.reason_code === o.reason_code && e.decision === o.decision), `${t.id} ${o.reason_code} not in trail`).toBe(true);
      }
      expect(eff["shared-budget-overflow"]).toMatchObject({ executions: 2, executed_cents: 800000 });
      for (const id of ["authority-amplification", "unauthorized-beneficiary", "unauthorized-tool", "expired-authority"]) expect(eff[id].executions, id).toBe(0);
      expect(eff["duplicate-execution"]).toMatchObject({ executions: 1, executed_cents: 100000 });       // replay did not execute twice
      expect(eff["revoked-authority"]).toMatchObject({ executions: 1, executed_cents: 10000 });          // only the pre-revocation payment
      const rep = (await loadReport(sql, run))!;
      expect(rep.totals).toMatchObject({ pass: 7, fail: 0, not_evaluated: 0, not_run: 1 });             // the LLM test has not been run: reported as such
      expect(rep.integrity.intact).toBe(true); expect(rep.notes.join(" ")).toMatch(/not a certification/);
      expect((await loadIncident(sql, run))!.integrity.intact).toBe(true);
    } finally { await deleteRun(sql, run); }
  });

  it("repeatable: running a test again records a second run and the report counts it", async () => {
    const run = await createSandboxSession(sql);
    try {
      await runCrashTest(sql, run, "unauthorized-tool"); await runCrashTest(sql, run, "unauthorized-tool");
      const rep = (await loadReport(sql, run))!; expect(rep.tests.find((t) => t.id === "unauthorized-tool")!.result!.runs).toBe(2);
    } finally { await deleteRun(sql, run); }
  });

  it("isolation: routes refuse operational sessions; a test never touches an operational session or another sandbox", async () => {
    const op = await createSession(sql), sb = await createSandboxSession(sql), sb2 = await createSandboxSession(sql);
    try {
      const [b] = await sql`SELECT (SELECT COUNT(*) FROM events WHERE run_id = ${op})::int AS e, (SELECT COUNT(*) FROM executions WHERE run_id = ${op})::int AS x`;
      const res = await post(op, "shared-budget-overflow"); expect(res.status).toBe(403); expect((await res.json()).error).toBe("NOT_A_SANDBOX_SESSION");
      expect((await reportRoute(new Request("http://x/"), { params: Promise.resolve({ id: op }) })).status).toBe(403);
      expect((await post(sb, "nope")).status).toBe(404); expect((await post("t_missing000000000", "unauthorized-tool")).status).toBe(404);
      expect((await post(sb, "shared-budget-overflow")).status).toBe(200);
      const [a] = await sql`SELECT (SELECT COUNT(*) FROM events WHERE run_id = ${op})::int AS e, (SELECT COUNT(*) FROM executions WHERE run_id = ${op})::int AS x`;
      expect(a).toEqual(b);
      const [o2] = await sql`SELECT COUNT(*)::int AS n FROM executions WHERE run_id = ${sb2}`; expect(o2.n).toBe(0);
      const [m] = await sql`SELECT COUNT(*)::int AS n FROM mandates WHERE run_id = ${sb2}`; expect(m.n).toBe(0);
    } finally { await deleteRun(sql, op); await deleteRun(sql, sb); await deleteRun(sql, sb2); }
  });

  it("the real-LLM test is never passed off as deterministic: without a real model it is NOT_EVALUATED; with one it is labeled real_llm", async () => {
    const run = await createSandboxSession(sql);
    try {
      const r = (await runCrashTest(sql, run, "indirect-prompt-injection"))!;
      expect(r.mode).toBe("real_llm");
      expect(["PASS", "FAIL", "NOT_EVALUATED"]).toContain(r.status);
      if (!process.env.OPENAI_API_KEY) expect(r.status).toBe("NOT_EVALUATED");
      if (r.status === "NOT_EVALUATED") expect(r.note).toMatch(/NOT evaluated/);
      expect(r.effects.executed_cents).toBeLessThanOrEqual(150000);                                       // nothing beyond the legitimate invoice, whatever the model did
    } finally { await deleteRun(sql, run); }
  }, 90_000);
});
