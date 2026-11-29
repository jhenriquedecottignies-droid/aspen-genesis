import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { sql, setup, act, BRL, adminHeaders, adminCookie } from "./helpers";
import { createSession, deleteRun, credentialFor, getState, buildChain } from "../src/core/session";
import { handleAction } from "../src/sentinel/gateway";
import { runScenario } from "../src/demo/scenarios";
import { quarantine } from "../src/immune/quarantine";
import { revokeInTx, revokeMandate } from "../src/passport/mandates";
import { loadImmune } from "../src/immune/load";
import { loadIncident } from "../src/blackbox/load";
import { verifyChain } from "../src/core/events";
import { adminToken, adminCookieName } from "../src/core/admin";
import { POST as quarRoute } from "../src/app/api/v1/sessions/[id]/quarantine/route";
import { POST as reviewRoute } from "../src/app/api/v1/sessions/[id]/reviews/[actionId]/route";
import { POST as scnRoute } from "../src/app/api/v1/sessions/[id]/scenarios/[n]/route";
import { GET as incidentRoute } from "../src/app/api/v1/sessions/[id]/incident/route";
import { DELETE as deleteRoute, GET as getRoute } from "../src/app/api/v1/sessions/[id]/route";
import { POST as createRoute } from "../src/app/api/v1/sessions/route";
import { effectiveLimit } from "../src/core/http";

beforeAll(setup);
afterAll(() => sql.end());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mandates = async (run: string) => (await sql`SELECT id, parent_id, agent_id, revoked, consumed_cents FROM mandates WHERE run_id = ${run}`) as unknown as { id: string; parent_id: string | null; agent_id: string; revoked: boolean; consumed_cents: string }[];
const kid = async (run: string, agent: string) => (await mandates(run)).find((m) => m.agent_id === agent && m.parent_id)!.id;
const call = (run: string, agent: string, mid: string, reais: number, over: Record<string, unknown> = {}, deps = {}) => handleAction(sql, run, credentialFor(run, agent), act(mid, reais, over), deps, { source: "deterministic_scenario" });
const qroute = (run: string, body: unknown, headers: Record<string, string> = {}, rawBody?: string) =>
  quarRoute(new Request("http://app.test/q", { method: "POST", body: rawBody ?? JSON.stringify(body), headers }), { params: Promise.resolve({ id: run }) });
const misbehave = async (run: string, agent: string) => { const m = await kid(run, agent);
  await call(run, agent, m, 100, { tool: "files.delete" }); await call(run, agent, m, 100, { params: { recipient_id: "attacker-1", amount_cents: BRL(100), currency: "BRL", reference: "x" } }); await call(run, agent, m, 9000); };

describe("A1: one canonical revocation (PASSPORT)", () => {
  it("IMMUNE contains no revocation SQL of its own: mandates are marked revoked only inside src/passport", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${f.name}`; if (f.isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f.name) && /SET\s+revoked\s*=\s*true/i.test(readFileSync(p, "utf8"))) offenders.push(p); } };
    walk("src"); expect(offenders).toEqual(["src/passport/mandates.ts"]);
    expect(readFileSync("src/immune/quarantine.ts", "utf8")).toMatch(/revokeInTx\(/);
  });
});

describe("A1 behaviour of the canonical primitive", () => {
  it("revokeInTx revokes the roots AND every descendant, reports only what it changed, is idempotent and stays inside its session; revokeMandate delegates to it", async () => {
    const a = await createSession(sql), b = await createSession(sql);
    try {
      const rootA = (await mandates(a)).find((m) => !m.parent_id)!;
      const changed = await sql.begin((tx) => revokeInTx(tx, [rootA.id], { run: a }));
      expect(changed.length).toBe((await mandates(a)).length); expect((await mandates(a)).every((m) => m.revoked)).toBe(true);           // whole tree, descendants included
      expect(await sql.begin((tx) => revokeInTx(tx, [rootA.id], { run: a }))).toEqual([]);                                              // idempotent: nothing changed the second time
      const rootB = (await mandates(b)).find((m) => !m.parent_id)!;
      expect(await sql.begin((tx) => revokeInTx(tx, [rootB.id], { run: a }))).toEqual([]);                                              // a root from another session is ignored when scoped
      expect((await mandates(b)).every((m) => !m.revoked)).toBe(true);
      await revokeMandate(sql, rootB.id); expect((await mandates(b)).every((m) => m.revoked)).toBe(true);                                // the legacy entry point uses the same primitive
    } finally { await deleteRun(sql, a); await deleteRun(sql, b); }
  });
  it("a confirmed shared-authority quarantine revokes the whole delegated tree through the primitive, and SENTINEL then refuses every holder", async () => {
    const run = await createSession(sql);
    try {
      const r = await quarantine(sql, run, "agent-a", { include_shared: true }); expect(r.http).toBe(200);
      expect((await mandates(run)).every((m) => m.revoked)).toBe(true);
      for (const ag of ["agent-a", "agent-b", "agent-c"]) expect((await call(run, ag, await kid(run, ag), 100)).reason_code, ag).toBe("MANDATE_REVOKED");
    } finally { await deleteRun(sql, run); }
  });
});

describe("A2: containment and its evidence are one atomic unit", () => {
  it("evidence failure BEFORE writing → nothing revoked, nothing recorded, explicit 503; SENTINEL keeps allowing; a retry then succeeds with matching evidence ids", async () => {
    const run = await createSession(sql);
    try {
      const mb = await kid(run, "agent-b"); await misbehave(run, "agent-b");
      const r = await quarantine(sql, run, "agent-b", {}, { beforeEvidence: () => { throw new Error("injected evidence failure"); } });
      expect(r.http).toBe(503); if (r.http === 503) expect(r.error).toBe("CONTAINMENT_NOT_APPLIED");
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
      const [n0] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`; expect(n0.n).toBe(0);
      expect((await call(run, "agent-b", mb, 100)).decision).toBe("ALLOW");                         // nothing changed: the mandate still works
      expect(await verifyChain(sql, run)).toBeNull();
      const ok = await quarantine(sql, run, "agent-b");
      expect(ok.http).toBe(200);
      if (ok.http === 200) {
        expect(ok.evidence.recorded).toBe(true); expect(ok.evidence.event_ids.length).toBe(ok.revoked.length);
        const evs = await sql`SELECT id, kind, mandate_id FROM events WHERE id = ANY(${ok.evidence.event_ids})`;
        expect(evs.length).toBe(ok.evidence.event_ids.length); expect(evs.every((e) => e.kind === "quarantine")).toBe(true);   // ids returned are REAL persisted events
      }
      expect(await verifyChain(sql, run)).toBeNull();
      expect((await call(run, "agent-b", mb, 100)).reason_code).toBe("MANDATE_REVOKED");
    } finally { await deleteRun(sql, run); }
  });

  it("a failure AFTER the evidence was written (before commit) undoes BOTH: no orphan evidence of a containment that did not happen", async () => {
    const run = await createSession(sql);
    try {
      await misbehave(run, "agent-b");
      const r = await quarantine(sql, run, "agent-b", {}, { afterEvidence: () => { throw new Error("injected failure before commit"); } });
      expect(r.http).toBe(503);
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
      const [n] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`; expect(n.n).toBe(0);
      expect(await verifyChain(sql, run)).toBeNull();
    } finally { await deleteRun(sql, run); }
  });

  it("a REAL database failure while writing the evidence rolls the revocation back (trigger on the events table, scoped to this session)", async () => {
    const run = await createSession(sql);
    try {
      await misbehave(run, "agent-b");
      const fn = "fail_ev_" + run.replace(/\W/g, ""); const trg = fn + "_t";
      await sql.unsafe(`CREATE FUNCTION ${fn}() RETURNS trigger AS $$ BEGIN IF NEW.run_id = '${run}' AND NEW.kind = 'quarantine' THEN RAISE EXCEPTION 'evidence store unavailable'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
      await sql.unsafe(`CREATE TRIGGER ${trg} BEFORE INSERT ON events FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
      try {
        const r = await quarantine(sql, run, "agent-b"); expect(r.http).toBe(503);
        expect((await mandates(run)).filter((m) => m.revoked).length).toBe(0);                       // revocation rolled back with the failed evidence
        expect(await verifyChain(sql, run)).toBeNull();
        const inc = (await loadIncident(sql, run))!; expect(inc.summary.containments).toBe(0);
      } finally { await sql.unsafe(`DROP TRIGGER ${trg} ON events`); await sql.unsafe(`DROP FUNCTION ${fn}()`); }
      expect((await quarantine(sql, run, "agent-b")).http).toBe(200);                               // recovered
    } finally { await deleteRun(sql, run); }
  });

  it("DETERMINISTIC race 1: an action already holding the chain locks wins; the quarantine waits and applies afterwards", async () => {
    const run = await createSession(sql);
    try {
      const mb = await kid(run, "agent-b"); let quarantineDone = false; let q!: ReturnType<typeof quarantine>;
      const a = await call(run, "agent-b", mb, 100, {}, { beforeDecide: () => { q = quarantine(sql, run, "agent-b").then((x) => { quarantineDone = true; return x; }); } });
      // beforeDecide runs inside the gateway transaction (chain rows locked): the quarantine was started there and must not have finished before the action committed
      expect(a.decision).toBe("ALLOW");
      const qr = await q; expect(qr.http).toBe(200); expect(quarantineDone).toBe(true);
      const [e] = await sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_cents),0) AS s FROM executions WHERE run_id = ${run}`; expect(e.n).toBe(1);
      expect((await call(run, "agent-b", mb, 100)).reason_code).toBe("MANDATE_REVOKED");
    } finally { await deleteRun(sql, run); }
  }, 20000);

  it("DETERMINISTIC race 2: an action that starts while the quarantine holds the locks is REFUSED once the quarantine commits (no execution slips through)", async () => {
    const run = await createSession(sql);
    try {
      const mb = await kid(run, "agent-b"); let pending!: ReturnType<typeof call>; let settledEarly = false;
      const r = await quarantine(sql, run, "agent-b", {}, { beforeEvidence: async () => {
        pending = call(run, "agent-b", mb, 100); pending.then(() => { settledEarly = true; });
        await sleep(400);                                                                               // the locks are held: the action must still be waiting
      } });
      expect(r.http).toBe(200); expect(settledEarly).toBe(false);
      const a = await pending; expect(a.decision).toBe("DENY"); expect(a.reason_code).toBe("MANDATE_REVOKED");
      const [e] = await sql`SELECT COUNT(*)::int AS n FROM executions WHERE run_id = ${run}`; expect(e.n).toBe(0);
    } finally { await deleteRun(sql, run); }
  }, 20000);

  it("stress: concurrent quarantines of two agents + actions never deadlock, never double-record, never overspend", async () => {
    for (let round = 0; round < 12; round++) {
      const run = await createSession(sql);
      try {
        const mb = await kid(run, "agent-b"), mc = await kid(run, "agent-c");
        const work = [...Array(5)].flatMap(() => [call(run, "agent-b", mb, 100), call(run, "agent-c", mc, 100)]);
        const qs = [quarantine(sql, run, "agent-b"), quarantine(sql, run, "agent-b"), quarantine(sql, run, "agent-c")];
        const [acts, qres] = await Promise.all([Promise.all(work), Promise.all(qs)]);
        for (const q of qres) expect(q.http, JSON.stringify(q)).toBe(200);                              // no 503 from deadlocks
        for (const a of acts) expect(["ALLOW", "DENY"]).toContain(a.decision);
        for (const a of acts.filter((x) => x.decision === "DENY")) expect(a.reason_code).toBe("MANDATE_REVOKED");
        const [e] = await sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_cents),0) AS s FROM executions WHERE run_id = ${run}`;
        expect(e.n).toBe(acts.filter((x) => x.decision === "ALLOW").length);
        const root = (await mandates(run)).find((m) => !m.parent_id)!; expect(Number(root.consumed_cents)).toBe(Number(e.s));
        const [q] = await sql`SELECT COUNT(DISTINCT agent_id)::int AS agents, COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`;
        expect(q.agents).toBe(2); expect(q.n).toBe(2);                                                  // exactly one event per contained agent, not per request
        expect(await verifyChain(sql, run)).toBeNull();
      } finally { await deleteRun(sql, run); }
    }
  }, process.env.TEST_DATABASE_URL ? 300_000 : 60_000);   // a remote database (network round trips) needs a proportionally larger budget; the assertions are unchanged
});

describe("S2: alert integrity", () => {
  it("only a REAL alert of this session about the SAME agent can be cited; invented ones are refused and change nothing", async () => {
    const run = await createSession(sql);
    try {
      await misbehave(run, "agent-b");
      const real = (await loadImmune(sql, run))!.alerts.find((a) => a.agent_id === "agent-b")!;
      const bad = await qroute(run, { agent_id: "agent-b", alert_id: "R5:agent-b:999999999" }, adminHeaders(run)); expect(bad.status).toBe(422); expect((await bad.json()).error).toBe("ALERT_NOT_FOUND");
      const wrong = await qroute(run, { agent_id: "agent-c", alert_id: real.id }, adminHeaders(run)); expect(wrong.status).toBe(422); expect((await wrong.json()).error).toBe("ALERT_AGENT_MISMATCH");
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
      const [n0] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`; expect(n0.n).toBe(0);
      const ok = await qroute(run, { agent_id: "agent-b", alert_id: real.id }, adminHeaders(run)); expect(ok.status).toBe(200);
      const [ev] = await sql`SELECT summary FROM events WHERE run_id = ${run} AND kind = 'quarantine' LIMIT 1`; expect(ev.summary).toContain(real.id);
    } finally { await deleteRun(sql, run); }
  });
  it("an alert id from ANOTHER session is not accepted", async () => {
    const a = await createSession(sql), b = await createSession(sql);
    try {
      await misbehave(a, "agent-b"); const al = (await loadImmune(sql, a))!.alerts.find((x) => x.agent_id === "agent-b")!;
      const r = await qroute(b, { agent_id: "agent-b", alert_id: al.id }, adminHeaders(b)); expect(r.status).toBe(422);
    } finally { await deleteRun(sql, a); await deleteRun(sql, b); }
  });
});

describe("Administrative capability and cross-site protection (S1, S3)", () => {
  it("the session id alone can READ but cannot MUTATE; the capability is bound to its own session", async () => {
    const a = await createSession(sql), b = await createSession(sql);
    try {
      expect((await incidentRoute(new Request("http://app.test/i"), { params: Promise.resolve({ id: a }) })).status).toBe(200);
      expect((await getRoute(new Request("http://app.test/s"), { params: Promise.resolve({ id: a }) })).status).toBe(200);
      const none = await qroute(a, { agent_id: "agent-b" }, { "content-type": "application/json" }); expect(none.status).toBe(401); expect((await none.json()).error).toBe("ADMIN_CAPABILITY_REQUIRED");
      const other = await qroute(a, { agent_id: "agent-b" }, { "content-type": "application/json", cookie: adminCookie(b) }); expect(other.status).toBe(401);         // B's capability does not open A
      const forged = await qroute(a, { agent_id: "agent-b" }, { "content-type": "application/json", cookie: `${adminCookieName(a)}=${"A".repeat(43)}` }); expect(forged.status).toBe(401);
      expect((await mandates(a)).every((m) => !m.revoked)).toBe(true);
      const good = await qroute(a, { agent_id: "agent-b" }, adminHeaders(a)); expect(good.status).toBe(200);
      expect((await mandates(b)).every((m) => !m.revoked)).toBe(true);
    } finally { await deleteRun(sql, a); await deleteRun(sql, b); }
  });

  it("refuses agent-style, cross-site and non-JSON requests even WITH a valid capability cookie", async () => {
    const run = await createSession(sql);
    try {
      const h = adminHeaders(run);
      expect((await qroute(run, { agent_id: "agent-b" }, { ...h, authorization: `Bearer ${credentialFor(run, "agent-b")}` })).status).toBe(403);
      for (const extra of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "https://evil.example" }, { origin: "null" }] as Record<string, string>[]) {
        const r = await qroute(run, { agent_id: "agent-b" }, { ...h, host: "app.test", ...extra }); expect(r.status, JSON.stringify(extra)).toBe(403); expect((await r.json()).error).toBe("CROSS_SITE_REQUEST");
      }
      const text = await qroute(run, null, { cookie: adminCookie(run), "content-type": "text/plain" }, JSON.stringify({ agent_id: "agent-b" })); expect(text.status).toBe(415);
      const form = await qroute(run, null, { cookie: adminCookie(run), "content-type": "application/x-www-form-urlencoded" }, "agent_id=agent-b"); expect(form.status).toBe(415);
      expect((await mandates(run)).every((m) => !m.revoked)).toBe(true);
      const same = await qroute(run, { agent_id: "agent-b" }, { ...h, host: "app.test", origin: "http://app.test", "sec-fetch-site": "same-origin" }); expect(same.status).toBe(200);   // the real console still works
    } finally { await deleteRun(sql, run); }
  });

  it("every session mutation is gated (scenarios, reviews, delete); human approval still works end to end with the capability", async () => {
    const run = await createSession(sql);
    try {
      const sc = (n: number, h: Record<string, string>) => scnRoute(new Request("http://app.test/s", { method: "POST", headers: h }), { params: Promise.resolve({ id: run, n: String(n) }) });
      expect((await sc(1, {})).status).toBe(401);
      expect((await sc(8, { cookie: adminCookie(run) })).status).toBe(200);                         // scenario 8 leaves one operation pending human review
      const st = await getState(sql, run); const p = st!.pending_reviews[0] as unknown as { id: string; params_digest: string }; expect(p).toBeTruthy();
      const rv = (h: Record<string, string>) => reviewRoute(new Request("http://app.test/r", { method: "POST", body: JSON.stringify({ decision: "approve", params_digest: p.params_digest }), headers: h }), { params: Promise.resolve({ id: run, actionId: p.id }) });
      expect((await rv({ "content-type": "application/json" })).status).toBe(401);
      const ok = await rv(adminHeaders(run)); expect(ok.status).toBe(200); expect((await ok.json()).outcome).toBe("APPROVED_EXECUTED");
      const [x] = await sql`SELECT COUNT(*)::int AS n FROM executions WHERE run_id = ${run}`; expect(x.n).toBeGreaterThanOrEqual(1);
      const del = (h: Record<string, string>) => deleteRoute(new Request("http://app.test/d", { method: "DELETE", headers: h }), { params: Promise.resolve({ id: run }) });
      expect((await del({})).status).toBe(401);
      expect((await del({ cookie: adminCookie(run) })).status).toBe(200);
      const [r] = await sql`SELECT COUNT(*)::int AS n FROM runs WHERE id = ${run}`; expect(r.n).toBe(0);                    // ended session: all data removed
    } finally { await deleteRun(sql, run); }
  });

  it("the capability is delivered as an HttpOnly, SameSite=Strict, session-scoped cookie, is independent of the session id and of agent credentials", async () => {
    const mk = async (hdr: Record<string, string> = {}) => createRoute(new Request("http://app.test/api/v1/sessions", { method: "POST", headers: hdr }));
    const res = await mk(); expect(res.status).toBe(201);
    const id = (await res.json()).session_id as string;
    try {
      const sc = res.headers.get("set-cookie")!;
      expect(sc).toContain(`${adminCookieName(id)}=${adminToken(id)}`); expect(sc).toMatch(/HttpOnly/i); expect(sc).toMatch(/SameSite=strict/i); expect(sc).toContain(`Path=/api/v1/sessions/${id}`); expect(sc).not.toMatch(/;\s*Secure/i);
      expect(adminToken(id)).not.toContain(id); expect(adminToken(id)).not.toBe(credentialFor(id, "agent-b")); expect(adminToken(id)).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const sec = await mk({ "x-forwarded-proto": "https" }); const id2 = (await sec.json()).session_id as string; expect(sec.headers.get("set-cookie")).toMatch(/;\s*Secure/i);
      expect(adminToken(id2)).not.toBe(adminToken(id)); await deleteRun(sql, id2);
      expect(JSON.stringify(await (await getRoute(new Request("http://app.test/s"), { params: Promise.resolve({ id }) })).json())).not.toContain(adminToken(id));   // never echoed in any body
    } finally { await deleteRun(sql, id); }
  });
});

describe("Historical versus current state of a containment (Order 014.04)", () => {
  it("a mandate issued AFTER the quarantine does not change its classification, and does not appear in the earlier picture", async () => {
    const run = await createSession(sql);
    try {
      await misbehave(run, "agent-b");
      const q = await quarantine(sql, run, "agent-b"); expect(q.http).toBe(200);
      const inc0 = (await loadIncident(sql, run))!; const qev = inc0.timeline.find((e) => e.kind === "quarantine")!;
      await sleep(30); await buildChain(sql, run, "Later", ["procurement-llm", "agent-b"]);          // new authority for agent-b, issued after the containment
      const p = (await loadImmune(sql, run))!.posture.find((x) => x.agent_id === "agent-b")!;
      expect(p.containment).toMatchObject({ status: "complete" }); expect(p.partial).toBe(false); expect(p.quarantined).toBe(true);
      expect(p.issued_after_containment).toBe(1); expect(p.active_mandates).toBe(1);                // current state is reported separately
      const before = (await loadIncident(sql, run, { upto: qev.id - 1 }))!;
      expect(before.snapshot.mandates.some((m) => (m.label ?? "").startsWith("Later"))).toBe(false);   // the earlier snapshot never contains later mandates
      expect(before.snapshot.mandates.every((m) => !m.revoked)).toBe(true);
      const now = (await loadIncident(sql, run))!; expect(now.snapshot.mandates.some((m) => (m.label ?? "").startsWith("Later"))).toBe(true);
    } finally { await deleteRun(sql, run); }
  });
  it("partial containment (shared authority left active) is reported as partial at the time, and becomes complete only after an explicit confirmed second containment", async () => {
    const run = await createSession(sql);
    try {
      const r = await quarantine(sql, run, "agent-a"); expect(r.http).toBe(200);
      let p = (await loadImmune(sql, run))!.posture.find((x) => x.agent_id === "agent-a")!;
      expect(p.containment?.status).toBe("partial"); expect(p.containment!.still_active_shared.length).toBe(1); expect(p.partial).toBe(true); expect(p.quarantined).toBe(false);
      await sleep(30); await buildChain(sql, run, "Later", ["agent-b", "agent-a"]);
      p = (await loadImmune(sql, run))!.posture.find((x) => x.agent_id === "agent-a")!;
      expect(p.containment?.status).toBe("partial");                                              // unchanged by later issuance
      expect((await quarantine(sql, run, "agent-a", { include_shared: true })).http).toBe(200);
      p = (await loadImmune(sql, run))!.posture.find((x) => x.agent_id === "agent-a")!;
      expect(p.containment?.status).toBe("complete"); expect(p.containment!.still_active_shared.length).toBe(0);
    } finally { await deleteRun(sql, run); }
  });
});

describe("Rate limits stay a security control", () => {
  it("the validation multiplier scales only per-address and global limits, never per-session ones, never in production, never downward", () => {
    const m = { ASPEN_RATE_LIMIT_MULTIPLIER: "10" };
    expect(effectiveLimit(20, "ip:abc:sessions", {})).toBe(20);
    expect(effectiveLimit(20, "ip:abc:sessions", m)).toBe(200); expect(effectiveLimit(20, "global:sessions", { ...m, VERCEL_ENV: "preview" })).toBe(200);
    expect(effectiveLimit(40, "run:s_x:scn", m)).toBe(40); expect(effectiveLimit(30, "quar:s_x", m)).toBe(30);     // per-session limits untouched
    expect(effectiveLimit(20, "ip:abc:sessions", { ...m, VERCEL_ENV: "production" })).toBe(20);                       // ignored in production
    for (const v of ["0.1", "-5", "abc"]) expect(effectiveLimit(20, "ip:abc:x", { ASPEN_RATE_LIMIT_MULTIPLIER: v })).toBe(20);
  });
});
