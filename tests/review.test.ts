import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, setup, BRL, adminCookie } from "./helpers";
import { createSession, credentialFor } from "../src/core/session";
import { handleAction } from "../src/sentinel/gateway";
import { decideReview } from "../src/sentinel/review";
import { revokeMandate } from "../src/passport/mandates";
import { decide } from "../src/sentinel/decide";
import { verifyChain } from "../src/core/events";
import { cleanupExpired } from "../src/core/cleanup";

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "postgres://postgres:aspen_local@127.0.0.1:54329/aspen";
beforeAll(setup);
afterAll(() => sql.end());

const mand = async (run: string, who: string) => (await sql`SELECT id FROM mandates WHERE run_id = ${run} AND label = ${"Session · " + who}`)[0].id as string;
const rootOf = async (run: string) => (await sql`SELECT id, consumed_cents FROM mandates WHERE run_id = ${run} AND label = 'Session · root'`)[0];
const exSum = async (run: string) => Number((await sql`SELECT COALESCE(SUM(amount_cents),0) s FROM executions WHERE run_id = ${run}`)[0].s);
const body = (m: string, cents: number, key: string) => ({ mandate_id: m, tool: "payments.transfer", operation: "transfer",
  params: { recipient_id: "supplier-1", amount_cents: cents, currency: "BRL", reference: "PO-REVIEW" }, idempotency_key: key });
const pay = (run: string, who: string, m: string, cents: number, key: string) => handleAction(sql, run, credentialFor(run, who), body(m, cents, key));
/** Creates a session with one operation held in REVIEW (R$ 4.800 > threshold R$ 4.500). */
async function held(cents = BRL(4800)) {
  const run = await createSession(sql); const m = await mand(run, "agent-a");
  const r = await pay(run, "agent-a", m, cents, "rev-" + Math.random().toString(36).slice(2) + "xxxx");
  expect(r).toMatchObject({ decision: "REVIEW", status: "PENDING_REVIEW" });
  const [a] = await sql`SELECT id, params_digest FROM actions WHERE id = ${r.action_id!}`;
  return { run, m, id: a.id as string, digest: a.params_digest as string };
}
const approve = (run: string, id: string, d: string) => decideReview(sql, run, id, { decision: "approve", params_digest: d });

describe("Human authorization of REVIEW operations", () => {
  it("approval executes exactly once, consumes the shared budget, is logged and keeps the trail intact", async () => {
    const h = await held();
    expect(await exSum(h.run)).toBe(0);                                    // held ⇒ nothing executed
    const r = await approve(h.run, h.id, h.digest);
    expect(r).toMatchObject({ http: 200, outcome: "APPROVED_EXECUTED", reason_code: "HUMAN_APPROVED", executed: true, decision: "ALLOW" });
    expect(await exSum(h.run)).toBe(BRL(4800));
    expect(Number((await rootOf(h.run)).consumed_cents)).toBe(BRL(4800));
    const [a] = await sql`SELECT status FROM actions WHERE id = ${h.id}`; expect(a.status).toBe("EXECUTED");
    expect((await sql`SELECT count(*)::int c FROM events WHERE run_id = ${h.run} AND kind = 'review' AND source = 'human_authority'`)[0].c).toBe(1);
    expect(await verifyChain(sql, h.run)).toBeNull();
  });
  it("an approval cannot be reused: a second approval, a reject after approve, and 10 concurrent approvals ⇒ one execution", async () => {
    const h = await held();
    const rs = await Promise.all(Array.from({ length: 10 }, () => approve(h.run, h.id, h.digest)));
    expect(rs.filter((r) => r.http === 200).length).toBe(1);
    expect(rs.filter((r) => r.http === 409 && r.reason_code === "NOT_PENDING").length).toBe(9);
    expect(await exSum(h.run)).toBe(BRL(4800));
    expect((await decideReview(sql, h.run, h.id, { decision: "reject", params_digest: h.digest })).http).toBe(409);
    expect((await sql`SELECT count(*)::int c FROM reviews WHERE action_id = ${h.id}`)[0].c).toBe(1);
  });
  it("approval is bound to the exact parameters: wrong digest ⇒ 409 and the request stays pending; tampered stored params ⇒ denied", async () => {
    const h = await held();
    const wrong = await approve(h.run, h.id, "0".repeat(64));
    expect(wrong).toMatchObject({ http: 409, reason_code: "DIGEST_MISMATCH" });
    expect((await sql`SELECT status FROM actions WHERE id = ${h.id}`)[0].status).toBe("PENDING_REVIEW"); expect(await exSum(h.run)).toBe(0);
    await sql`UPDATE actions SET params = jsonb_set(params, '{reference}', '"CHANGED-AFTER-REVIEW"') WHERE id = ${h.id}`;
    const t = await approve(h.run, h.id, h.digest);
    expect(t).toMatchObject({ http: 200, reason_code: "PARAMS_TAMPERED", executed: false }); expect(await exSum(h.run)).toBe(0);
  });
  it("revoked ancestor mandate ⇒ approval is denied (MANDATE_REVOKED); nothing executes", async () => {
    const h = await held(); await revokeMandate(sql, (await rootOf(h.run)).id);
    const r = await approve(h.run, h.id, h.digest);
    expect(r).toMatchObject({ outcome: "APPROVED_DENIED", reason_code: "MANDATE_REVOKED", executed: false }); expect(await exSum(h.run)).toBe(0);
    expect((await sql`SELECT status FROM actions WHERE id = ${h.id}`)[0].status).toBe("DENIED");
  });
  it("approval cannot widen the shared budget: if the chain budget was spent meanwhile ⇒ BUDGET_EXCEEDED", async () => {
    const h = await held();
    expect((await pay(h.run, "agent-b", await mand(h.run, "agent-b"), BRL(4000), "b-spend-xxxxxxx")).decision).toBe("ALLOW");
    expect((await pay(h.run, "agent-c", await mand(h.run, "agent-c"), BRL(4000), "c-spend-xxxxxxx")).decision).toBe("ALLOW"); // R$ 2.000 left < 4.800
    const r = await approve(h.run, h.id, h.digest);
    expect(r).toMatchObject({ outcome: "APPROVED_DENIED", reason_code: "BUDGET_EXCEEDED", executed: false });
    expect(await exSum(h.run)).toBe(BRL(8000));
  });
  it("expired review ⇒ REVIEW_EXPIRED; reject ⇒ nothing executes and cannot be approved later", async () => {
    const e = await held(); await sql`UPDATE actions SET review_expires_at = now() - interval '1 minute' WHERE id = ${e.id}`;
    expect(await approve(e.run, e.id, e.digest)).toMatchObject({ outcome: "EXPIRED", reason_code: "REVIEW_EXPIRED", executed: false }); expect(await exSum(e.run)).toBe(0);
    const j = await held();
    expect(await decideReview(sql, j.run, j.id, { decision: "reject", params_digest: j.digest })).toMatchObject({ outcome: "REJECTED", executed: false });
    expect((await approve(j.run, j.id, j.digest)).http).toBe(409); expect(await exSum(j.run)).toBe(0);
  });
  it("only REVIEW operations can be approved (ALLOW/DENY actions ⇒ 409); other sessions cannot see or approve them (404)", async () => {
    const run = await createSession(sql); const m = await mand(run, "agent-a");
    const ok = await pay(run, "agent-a", m, BRL(1000), "ok-action-xxxxxxx"); const no = await pay(run, "agent-a", m, BRL(9000), "no-action-xxxxxxx");
    for (const r of [ok, no]) { const [a] = await sql`SELECT params_digest FROM actions WHERE id = ${r.action_id!}`; expect((await approve(run, r.action_id!, a.params_digest)).http).toBe(409); }
    expect(await exSum(run)).toBe(BRL(1000));
    const h = await held(); const other = await createSession(sql);
    expect((await approve(other, h.id, h.digest)).http).toBe(404); expect(await exSum(h.run)).toBe(0);
    expect((await decideReview(sql, h.run, "not-a-uuid", { decision: "approve", params_digest: h.digest })).http).toBe(404);
  });
  it("race: approval vs revocation of the root ⇒ always consistent (ledger == executions), never executes after the revoke", async () => {
    for (let round = 0; round < 4; round++) {
      const h = await held(); const root = (await rootOf(h.run)).id;
      let revokedAt = Infinity;
      const [r] = await Promise.all([approve(h.run, h.id, h.digest), (async () => { await revokeMandate(sql, root); revokedAt = Date.now(); })()]);
      const ex = await exSum(h.run);
      if (r.executed) expect(ex).toBe(BRL(4800)); else { expect(ex).toBe(0); expect(r.reason_code).toBe("MANDATE_REVOKED"); }
      expect(Number((await rootOf(h.run)).consumed_cents)).toBe(ex);
      expect(revokedAt).toBeLessThan(Infinity);
      // after the revoke has committed, nothing else may execute
      const again = await approve(h.run, h.id, h.digest); expect(again.http).toBe(409);
    }
  });
  it("decide(): approval disables ONLY the review threshold — scope, per-tx limit and budget still apply", () => {
    const m = { tools: ["payments.transfer"], recipients: ["supplier-1"], per_tx_cents: 500000, review_above_cents: 450000 };
    const i = { tool: "payments.transfer", recipient_id: "supplier-1", amount_cents: 480000, mandate: m, chain_remaining_cents: [1000000] };
    expect(decide(i).decision).toBe("REVIEW"); expect(decide({ ...i, approved: true }).decision).toBe("ALLOW");
    expect(decide({ ...i, approved: true, amount_cents: 600000 }).reason).toBe("PER_TX_LIMIT_EXCEEDED");
    expect(decide({ ...i, approved: true, tool: "admin.delete" }).reason).toBe("TOOL_NOT_ALLOWED");
    expect(decide({ ...i, approved: true, recipient_id: "evil" }).reason).toBe("RECIPIENT_NOT_ALLOWED");
    expect(decide({ ...i, approved: true, chain_remaining_cents: [100000] }).reason).toBe("BUDGET_EXCEEDED");
  });
  it("HTTP route: 400 bad body, 409 wrong digest, 200 approve, 409 replay; state exposes the pending item with digest and available authority", async () => {
    const { POST } = await import("../src/app/api/v1/sessions/[id]/reviews/[actionId]/route");
    const { GET } = await import("../src/app/api/v1/sessions/[id]/route");
    const h = await held();
    const st = await (await GET(new Request("http://x/"), { params: Promise.resolve({ id: h.run }) })).json();
    expect(st.pending_reviews).toHaveLength(1);
    expect(st.pending_reviews[0]).toMatchObject({ id: h.id, params_digest: h.digest, amount_cents: BRL(4800), recipient_id: "supplier-1", authority_available_cents: BRL(10000) });
    const call = (b: unknown) => POST(new Request("http://x/", { method: "POST", headers: { "x-forwarded-for": "5.5.5." + Math.floor(Math.random() * 250), "content-type": "application/json", cookie: adminCookie(h.run) }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: h.run, actionId: h.id }) });
    expect((await call({ decision: "maybe" })).status).toBe(400);
    expect((await call({ decision: "approve", params_digest: "f".repeat(64) })).status).toBe(409);
    expect((await call({ decision: "approve", params_digest: h.digest })).status).toBe(200);
    expect((await call({ decision: "approve", params_digest: h.digest })).status).toBe(409);
    const st2 = await (await GET(new Request("http://x/"), { params: Promise.resolve({ id: h.run }) })).json();
    expect(st2.pending_reviews).toHaveLength(0); expect(st2.review_history[0]).toMatchObject({ outcome: "APPROVED_EXECUTED" });
  });
  it("session deletion also removes review records", async () => {
    const h = await held(); await approve(h.run, h.id, h.digest);
    await sql`UPDATE runs SET created_at = now() - interval '30 hours' WHERE id = ${h.run}`; await cleanupExpired(sql);
    expect((await sql`SELECT count(*)::int c FROM reviews WHERE run_id = ${h.run}`)[0].c).toBe(0);
  });
});
