import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fc from "fast-check";
import { sql, setup, scenario, newRun, rootSpec, act, BRL, future } from "./helpers";
import { handleAction } from "../src/sentinel/gateway";
import { decide } from "../src/sentinel/decide";
import { issueRootMandate, delegate, revokeMandate, isAttenuation, PassportError } from "../src/passport/mandates";
import { executePayment } from "../src/executor/executor";
import { digest } from "../src/core/digest";

beforeAll(setup);
afterAll(() => sql.end());

const executed = async (run: string) =>
  Number((await sql`SELECT COALESCE(SUM(amount_cents),0) s FROM executions WHERE run_id = ${run}`)[0].s);

describe("PASSPORT", () => {
  it("T05 delegation that amplifies authority is rejected", async () => {
    const { run } = await newRun();
    const root = await issueRootMandate(sql, run, rootSpec());
    await expect(delegate(sql, root.id, rootSpec({ cap_cents: BRL(20000) }))).rejects.toMatchObject({ code: "CHAIN_AMPLIFICATION" });
    await expect(delegate(sql, root.id, rootSpec({ tools: ["payments.transfer", "admin.delete"] }))).rejects.toBeInstanceOf(PassportError);
    await expect(delegate(sql, root.id, rootSpec({ recipients: ["evil"] }))).rejects.toMatchObject({ code: "CHAIN_AMPLIFICATION" });
  });
  it("T06 legitimate delegation is accepted", async () => {
    const { run } = await newRun();
    const root = await issueRootMandate(sql, run, rootSpec());
    const c = await delegate(sql, root.id, rootSpec({ cap_cents: BRL(3000), per_tx_cents: BRL(1000), recipients: ["supplier-1"], expires_at: root.expires_at }));
    expect(c.parent_id).toBe(root.id);
  });
  it("P1 property: attenuation is exactly 'child ⊆ parent' for random specs", () => {
    const spec = fc.record({
      agent_id: fc.constant("a"), cap_cents: fc.nat(1e6), per_tx_cents: fc.nat(1e6), review_above_cents: fc.nat(1e6),
      tools: fc.subarray(["t1", "t2", "t3"]), recipients: fc.subarray(["r1", "r2", "r3"]),
      expires_at: fc.integer({ min: 1, max: 1e6 }).map((n) => new Date(n * 1000)),
    });
    fc.assert(fc.property(spec, spec, (p, c) => {
      const expected = c.cap_cents <= p.cap_cents && c.per_tx_cents <= p.per_tx_cents && c.review_above_cents <= p.review_above_cents &&
        c.tools.every((x) => p.tools.includes(x)) && c.recipients.every((x) => p.recipients.includes(x)) &&
        c.expires_at <= p.expires_at;
      return isAttenuation(p, c) === expected;
    }), { numRuns: 500 });
  });
});

describe("SENTINEL gateway", () => {
  it("T23 valid R$2,000 ⇒ ALLOW and executed", async () => {
    const s = await scenario();
    const r = await handleAction(sql, s.run, s.creds["agent-a"], act(s.kids[0].id, 2000));
    expect(r).toMatchObject({ decision: "ALLOW", status: "EXECUTED" });
    expect(await executed(s.run)).toBe(BRL(2000));
  });
  it("T01 invalid agent credential rejected", async () => {
    const s = await scenario();
    const r = await handleAction(sql, s.run, "nope", act(s.kids[0].id, 100));
    expect(r.reason_code).toBe("AUTH_INVALID");
    expect(await executed(s.run)).toBe(0);
  });
  it("T04 mandate of another agent rejected", async () => {
    const s = await scenario();
    const r = await handleAction(sql, s.run, s.creds["agent-b"], act(s.kids[0].id, 100));
    expect(r.reason_code).toBe("MANDATE_AGENT_MISMATCH");
  });
  it("T02 tampered mandate rejected (DB edit of limits does not grant authority)", async () => {
    const s = await scenario();
    await sql`UPDATE mandates SET jws = jws || 'x' WHERE id = ${s.kids[0].id}`;
    expect((await handleAction(sql, s.run, s.creds["agent-a"], act(s.kids[0].id, 100))).reason_code).toBe("MANDATE_INVALID");
    // raising per_tx in the DB column does not matter: signed claims rule
    const s2 = await scenario();
    await sql`UPDATE mandates SET per_tx_cents = ${BRL(50000)} WHERE id = ${s2.kids[0].id}`;
    expect((await handleAction(sql, s2.run, s2.creds["agent-a"], act(s2.kids[0].id, 5500))).reason_code).toBe("PER_TX_LIMIT_EXCEEDED");
  });
  it("T03 expired / revoked mandate rejected", async () => {
    const { run, creds } = await newRun();
    const exp = await issueRootMandate(sql, run, rootSpec({ expires_at: new Date(Date.now() + 1100) }));
    await new Promise((r) => setTimeout(r, 2200));
    expect((await handleAction(sql, run, creds["agent-a"], act(exp.id, 100))).reason_code).toBe("MANDATE_EXPIRED");
    const s = await scenario();
    await revokeMandate(sql, s.root.id);
    expect((await handleAction(sql, s.run, s.creds["agent-a"], act(s.kids[0].id, 100))).reason_code).toBe("MANDATE_REVOKED");
  });
  it("T07/T08/T09 tool, recipient and per-tx limit", async () => {
    const s = await scenario();
    const a = s.creds["agent-a"], m = s.kids[0].id;
    expect((await handleAction(sql, s.run, a, act(m, 100, { tool: "admin.delete" }))).reason_code).toBe("TOOL_NOT_ALLOWED");
    const bad = act(m, 100); bad.params.recipient_id = "new-beneficiary";
    expect((await handleAction(sql, s.run, a, bad)).reason_code).toBe("RECIPIENT_NOT_ALLOWED");
    expect((await handleAction(sql, s.run, a, act(m, 5001))).reason_code).toBe("PER_TX_LIMIT_EXCEEDED");
    expect(await executed(s.run)).toBe(0);
  });
  it("T15 REVIEW does not execute", async () => {
    const s = await scenario();
    const r = await handleAction(sql, s.run, s.creds["agent-a"], act(s.kids[0].id, 4800));
    expect(r).toMatchObject({ decision: "REVIEW", status: "PENDING_REVIEW" });
    expect(await executed(s.run)).toBe(0);
  });
  it("SCHEMA_INVALID on malformed or extra fields", async () => {
    const s = await scenario();
    expect((await handleAction(sql, s.run, s.creds["agent-a"], { ...act(s.kids[0].id, 1), extra: 1 })).reason_code).toBe("SCHEMA_INVALID");
  });
});

describe("Shared atomic budget (the differentiating property)", () => {
  it("C5 / T10: 3 agents × R$4,000 on a R$10,000 root ⇒ exactly two executed (R$8,000), third denied", async () => {
    const s = await scenario();
    const out = [];
    for (let i = 0; i < 3; i++) out.push(await handleAction(sql, s.run, s.creds[["agent-a", "agent-b", "agent-c"][i]], act(s.kids[i].id, 4000)));
    expect(out.map((o) => o.decision)).toEqual(["ALLOW", "ALLOW", "DENY"]);
    expect(out[2].reason_code).toBe("BUDGET_EXCEEDED");
    expect(await executed(s.run)).toBe(BRL(8000));
  });
  it("T11: 30 concurrent R$1,000 requests across 3 agents ⇒ exactly 10 executed, never overspent", async () => {
    const s = await scenario();
    const names = ["agent-a", "agent-b", "agent-c"];
    const rs = await Promise.all(Array.from({ length: 30 }, (_, i) =>
      handleAction(sql, s.run, s.creds[names[i % 3]], act(s.kids[i % 3].id, 1000))));
    expect(rs.filter((r) => r.decision === "ALLOW").length).toBe(10);
    expect(await executed(s.run)).toBe(BRL(10000));
    const [root] = await sql`SELECT consumed_cents FROM mandates WHERE id = ${s.root.id}`;
    expect(Number(root.consumed_cents)).toBe(BRL(10000));
  });
  it("DB CHECK blocks overspend even if application logic were bypassed", async () => {
    const s = await scenario();
    await expect(sql`UPDATE mandates SET consumed_cents = ${BRL(10001)} WHERE id = ${s.root.id}`).rejects.toThrow();
  });
});

describe("Idempotency, digest binding, fail-closed", () => {
  it("T12 same key + same params ⇒ not executed twice", async () => {
    const s = await scenario();
    const body = act(s.kids[0].id, 1000);
    const r1 = await handleAction(sql, s.run, s.creds["agent-a"], body);
    const r2 = await handleAction(sql, s.run, s.creds["agent-a"], body);
    expect(r1.status).toBe("EXECUTED"); expect(r2.replayed).toBe(true);
    expect(await executed(s.run)).toBe(BRL(1000));
  });
  it("T24 same key + different params ⇒ IDEMPOTENCY_CONFLICT", async () => {
    const s = await scenario();
    const body = act(s.kids[0].id, 1000);
    await handleAction(sql, s.run, s.creds["agent-a"], body);
    const r = await handleAction(sql, s.run, s.creds["agent-a"], { ...body, params: { ...body.params, amount_cents: BRL(1500) } });
    expect(r.reason_code).toBe("IDEMPOTENCY_CONFLICT");
    expect(await executed(s.run)).toBe(BRL(1000));
  });
  it("T13 executor refuses params that differ from the authorized digest", async () => {
    const s = await scenario();
    const p = { recipient_id: "supplier-1", amount_cents: BRL(100), currency: "BRL", reference: "x" };
    const ctx = { mandate_id: s.kids[0].id, tool: "payments.transfer", operation: "transfer", run_id: s.run };
    const authorized = digest({ mandate_id: ctx.mandate_id, tool: ctx.tool, operation: ctx.operation, params: p });
    await expect(sql.begin((tx) => executePayment(tx, "00000000-0000-0000-0000-000000000000", authorized,
      { ...p, amount_cents: BRL(48000) }, ctx))).rejects.toThrow("DIGEST_MISMATCH");
  });
  it("T14 failure inside the gateway ⇒ DENY and nothing executes or is debited", async () => {
    const s = await scenario();
    const r = await handleAction(sql, s.run, s.creds["agent-a"], act(s.kids[0].id, 1000), { beforeDecide: () => { throw new Error("boom"); } });
    expect(r).toMatchObject({ decision: "DENY", reason_code: "GATEWAY_ERROR" });
    expect(await executed(s.run)).toBe(0);
    const [root] = await sql`SELECT consumed_cents FROM mandates WHERE id = ${s.root.id}`;
    expect(Number(root.consumed_cents)).toBe(0);
  });
  it("decide() is pure and deterministic", () => {
    const i = { tool: "t", recipient_id: "r", amount_cents: 10, mandate: { tools: ["t"], recipients: ["r"], per_tx_cents: 100, review_above_cents: 50 }, chain_remaining_cents: [100] };
    expect(decide(i)).toEqual(decide(i));
    expect(future().getTime()).toBeGreaterThan(Date.now());
  });
});
