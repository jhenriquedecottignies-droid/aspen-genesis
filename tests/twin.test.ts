/**
 * Digital Risk Twin V0.1: unit tests of the pure model. ALL DATA BELOW IS SYNTHETIC (built in memory, no database, no API).
 * Monetary values are integer cents.
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { analyse, blastRadius, simulate, applyWhatIf, cloneSnapshot, type SnapMandate, type TwinSnapshot } from "../src/twin";
import type { State } from "../src/ui/session";
import { AGENTS, CHAIN_AGENTS, POLICY, RECIPIENTS, baseSpec } from "../src/core/session";
import twinDict from "../src/i18n/dict/twin";

const NOW = Date.parse("2026-11-30T12:00:00Z");
const FUTURE = "2026-11-30T18:00:00.000Z", PAST = "2026-11-30T11:00:00.000Z";
const R = (reais: number) => reais * 100;

/** SYNTHETIC mandate factory. */
const M = (id: string, parent: string | null, agent: string, over: Partial<SnapMandate> = {}): SnapMandate => ({
  id, parent_id: parent, agent_id: agent, label: `synthetic ${id}`, cap_cents: R(10000), per_tx_cents: R(5000), review_above_cents: R(4500),
  consumed_cents: 0, revoked: false, expires_at: FUTURE, tools: ["payments.transfer"], recipients: ["supplier-1", "supplier-2"], fingerprint: "synthetic00", alg: "EdDSA (Ed25519)", ...over,
});
const snap = (mandates: SnapMandate[], extra: Partial<TwinSnapshot> = {}): TwinSnapshot => ({
  run: "synthetic-run", agents: [{ id: "agent-a", display_name: "A", kind: "fixture" }, { id: "agent-b", display_name: "B", kind: "fixture" }, { id: "agent-c", display_name: "C", kind: "fixture" }],
  mandates, executed: { total_cents: mandates.filter((m) => !m.parent_id).reduce((a, m) => a + m.consumed_cents, 0), count: 0 }, ...extra,
});
const deepFreeze = <T,>(o: T): T => { if (o && typeof o === "object") { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };

describe("Twin: authority without consumption", () => {
  it("root + one delegated child: granted = root cap, exposure counted once", () => {
    const a = analyse(snap([M("r", null, "agent-a"), M("k", "r", "agent-b", { cap_cents: R(3000), per_tx_cents: R(2000), review_above_cents: R(1500) })]), NOW);
    expect(a.totals.granted).toEqual({ cents: R(10000), partial: false, excluded: [] });
    expect(a.totals.consumed.cents).toBe(0);
    expect(a.totals.exposure).toEqual({ cents: R(10000), partial: false, excluded: [] });
    expect(a.nodes.k.chain_remaining).toEqual({ ok: true, cents: R(3000) });
    expect(a.nodes.k.binding).toBe("own_cap");
    expect(a.nodes.k.max_single).toEqual({ ok: true, cents: R(2000) });
    expect(a.nodes.k.max_single_without_review).toEqual({ ok: true, cents: R(1500) });
    expect(a.nodes.k.path).toEqual(["r", "k"]);
    expect(a.agents.find((x) => x.id === "agent-b")!.exposure.cents).toBe(R(3000));
    expect(a.totals.agents_with_authority).toBe(2);
    expect(a.effects.loss).toBe("not_modelled");
  });
});

describe("Twin: consumption", () => {
  it("partially consumed: the engine debits the whole chain, remaining = min over chain", () => {
    // agent-b spent R$ 2,500 through k → recorded on k AND on r (as SENTINEL does)
    const a = analyse(snap([M("r", null, "agent-a", { consumed_cents: R(2500) }), M("k", "r", "agent-b", { cap_cents: R(3000), consumed_cents: R(2500) })]), NOW);
    expect(a.totals.consumed.cents).toBe(R(2500));
    expect(a.totals.exposure.cents).toBe(R(7500));
    expect(a.nodes.k.chain_remaining).toEqual({ ok: true, cents: R(500) });
    expect(a.nodes.k.max_single).toEqual({ ok: true, cents: R(500) });
    expect(a.effects.consistent).toBe(true);
  });
  it("fully consumed root: every descendant is bound by the exhausted ancestor budget", () => {
    const a = analyse(snap([M("r", null, "agent-a", { consumed_cents: R(10000) }), M("k", "r", "agent-b", { consumed_cents: R(10000) }), M("j", "r", "agent-c")]), NOW);
    expect(a.totals.exposure.cents).toBe(0);
    expect(a.totals.exposure.partial).toBe(false);
    expect(a.nodes.j.chain_remaining).toEqual({ ok: true, cents: 0 });
    expect(a.nodes.j.binding).toBe("ancestor_budget");
    expect(a.nodes.j.binding_id).toBe("r");
    expect(a.totals.agents_with_authority).toBe(0);
  });
});

describe("Twin: revocation and expiry", () => {
  it("revoked mandate: itself and descendants inactive, exposure 0 for that branch", () => {
    const a = analyse(snap([M("r", null, "agent-a"), M("k", "r", "agent-b", { revoked: true, cap_cents: R(3000) }), M("g", "k", "agent-c", { cap_cents: R(1000) }), M("j", "r", "agent-c", { cap_cents: R(3000) })]), NOW);
    expect(a.nodes.k.status).toBe("revoked");
    expect(a.nodes.g.own_status).toBe("active");
    expect(a.nodes.g.status).toBe("revoked");
    expect(a.nodes.g.status_cause).toBe("k");
    expect(a.nodes.g.chain_remaining).toEqual({ ok: true, cents: 0 });
    expect(a.agents.find((x) => x.id === "agent-b")!.exposure.cents).toBe(0);
    expect(a.agents.find((x) => x.id === "agent-c")!.exposure.cents).toBe(R(3000));   // only via j
  });
  it("expired root: the whole tree is inactive; a revoked root makes root remaining 0 but keeps granted/consumed history", () => {
    const a = analyse(snap([M("r", null, "agent-a", { expires_at: PAST, consumed_cents: R(1000) }), M("k", "r", "agent-b", { consumed_cents: R(1000) })]), NOW);
    expect(a.nodes.r.status).toBe("expired");
    expect(a.nodes.k.status).toBe("expired");
    expect(a.totals.exposure.cents).toBe(0);
    expect(a.totals.granted.cents).toBe(R(10000));
    expect(a.totals.consumed.cents).toBe(R(1000));
    expect(a.roots[0].remaining).toEqual({ ok: true, cents: 0 });
  });
  it("expiry is evaluated at the given instant (deterministic): same snapshot, two instants", () => {
    const s = snap([M("r", null, "agent-a", { expires_at: "2026-11-30T12:00:00.000Z" })]);
    expect(analyse(s, NOW - 1).nodes.r.status).toBe("active");
    expect(analyse(s, NOW).nodes.r.status).toBe("expired");
  });
});

describe("Twin: delegation chains, shared budgets, no double counting", () => {
  it("three-level chain: min along the chain binds", () => {
    const a = analyse(snap([M("r", null, "agent-a", { consumed_cents: R(9000) }), M("k", "r", "agent-b", { cap_cents: R(5000), consumed_cents: R(1000) }), M("g", "k", "agent-c", { cap_cents: R(4000), consumed_cents: R(1000) })]), NOW);
    expect(a.nodes.g.chain_remaining).toEqual({ ok: true, cents: R(1000) });  // root: 1,000 left
    expect(a.nodes.g.binding_id).toBe("r");
    expect(a.nodes.g.depth).toBe(2);
  });
  it("Scenario-5 shape: three agents share R$ 10,000; R$ 8,000 executed; R$ 2,000 left — counted ONCE, not 3×", () => {
    const ms = [M("r", null, "agent-a", { consumed_cents: R(8000) }), M("ka", "r", "agent-a", { consumed_cents: R(4000) }), M("kb", "r", "agent-b", { consumed_cents: R(4000) }), M("kc", "r", "agent-c")];
    const a = analyse(snap(ms), NOW);
    expect(a.totals.exposure.cents).toBe(R(2000));
    for (const id of ["ka", "kb", "kc"]) expect(a.nodes[id].chain_remaining).toEqual({ ok: true, cents: R(2000) });
    // per-agent: each could authorise R$ 2,000, but the session total is still R$ 2,000 (Σ per-agent would be 6,000: never summed)
    expect(a.agents.filter((x) => x.exposure.cents === R(2000)).length).toBe(3);
    expect(a.totals.exposure.cents).not.toBe(a.agents.reduce((s, x) => s + x.exposure.cents, 0));
  });
  it("an agent holding several children of one root is bounded by the root (flow = min(rem root, Σ children)), counted once", () => {
    const a = analyse(snap([M("r", null, "agent-a", { consumed_cents: R(1000) }), M("k1", "r", "agent-b", { cap_cents: R(6000) }), M("k2", "r", "agent-b", { cap_cents: R(6000) }),
      M("k3", "r", "agent-c", { cap_cents: R(2000) }), M("k4", "r", "agent-c", { cap_cents: R(1500) })]), NOW);
    expect(a.agents.find((x) => x.id === "agent-b")!.exposure.cents).toBe(R(9000));   // min(9,000, 6,000 + 6,000)
    expect(a.agents.find((x) => x.id === "agent-c")!.exposure.cents).toBe(R(3500));   // min(9,000, 2,000 + 1,500)
    expect(a.totals.exposure.cents).toBe(R(9000));
    const b = blastRadius(a, { kind: "mandate", id: "k1" });
    expect(b.exposure.cents).toBe(R(6000));
    expect(b.agents).toEqual(["agent-b"]);
  });
  it("independent roots add up; the same agent in two roots sums across roots only", () => {
    const a = analyse(snap([M("r1", null, "agent-a", { consumed_cents: R(4000) }), M("r2", null, "agent-a", { cap_cents: R(3000) })]), NOW);
    expect(a.totals.exposure.cents).toBe(R(6000) + R(3000));
    expect(a.agents.find((x) => x.id === "agent-a")!.exposure.cents).toBe(R(9000));
    expect(a.totals.granted.cents).toBe(R(13000));
  });
  it("blast radius of an agent / human is reach of authority (mandates, agents, tools, recipients)", () => {
    const a = analyse(snap([M("r", null, "agent-a"), M("k", "r", "agent-b", { cap_cents: R(3000), recipients: ["supplier-1"] }), M("g", "k", "agent-c", { cap_cents: R(1000), recipients: ["supplier-1"] })]), NOW);
    const b = blastRadius(a, { kind: "agent", id: "agent-b" });
    expect(b.mandates).toEqual(["k", "g"]);
    expect(b.agents).toEqual(["agent-b", "agent-c"]);
    expect(b.recipients).toEqual(["supplier-1"]);
    expect(b.exposure.cents).toBe(R(3000));
    expect(blastRadius(a, { kind: "human", id: "human" }).exposure.cents).toBe(R(10000));
  });
  it("empty scope means nothing can be authorised (known 0, not unknown)", () => {
    const a = analyse(snap([M("r", null, "agent-a", { tools: [] })]), NOW);
    expect(a.nodes.r.binding).toBe("no_scope");
    expect(a.nodes.r.chain_remaining).toEqual({ ok: true, cents: 0 });
  });
});

describe("Twin: missing or invalid data is never 0", () => {
  it("missing ancestor → unknown + unavailable; totals partial", () => {
    const a = analyse(snap([M("r", null, "agent-a"), M("x", "ghost", "agent-b")]), NOW);
    expect(a.nodes.x.status).toBe("unknown");
    expect(a.nodes.x.chain_remaining).toEqual({ ok: false, reason: "MISSING_ANCESTOR" });
    expect(a.orphans).toEqual(["x"]);
    expect(a.totals.exposure).toEqual({ cents: R(10000), partial: true, excluded: ["x"] });
    expect(a.agents.find((y) => y.id === "agent-b")!.exposure.partial).toBe(true);
  });
  it("invalid amounts / expiry → unavailable, root excluded from totals", () => {
    const bad = M("r", null, "agent-a", { cap_cents: 1.5 as number });
    const a = analyse(snap([bad, M("q", null, "agent-b", { expires_at: "not a date" })]), NOW);
    expect(a.nodes.r.cap).toEqual({ ok: false, reason: "INVALID_AMOUNT" });
    expect(a.nodes.q.status).toBe("unknown");
    expect(a.totals.granted.partial).toBe(true);
    expect(a.totals.exposure).toEqual({ cents: 0, partial: true, excluded: ["r", "q"] });
  });
  it("no data → empty analysis, effects unavailable, consistency not claimed", () => {
    const a = analyse({}, NOW);
    expect(a.empty).toBe(true);
    expect(a.effects.executed.ok).toBe(false);
    expect(a.effects.consistent).toBeNull();
  });
  it("blocked operations come only from the loaded events window and are labelled partial", () => {
    const a = analyse(snap([M("r", null, "agent-a")], { events: [{ id: 1, kind: "action", decision: "DENY", amount_cents: R(100), reason_code: "TOOL_NOT_ALLOWED" }, { id: 2, kind: "action", decision: "DENY", amount_cents: null, reason_code: "AUTH_INVALID" }] }), NOW);
    expect(a.effects.blocked_in_window).toEqual({ count: 2, cents_with_amount: R(100), without_amount: 1, partial: true });
  });
});

describe("Twin: what-if is non-destructive", () => {
  const base = () => snap([M("r", null, "agent-a", { consumed_cents: R(2000) }), M("k", "r", "agent-b", { cap_cents: R(3000), consumed_cents: R(2000) }), M("g", "k", "agent-c", { cap_cents: R(1000) }), M("j", "r", "agent-c", { cap_cents: R(3000) })]);

  it("A revoke: subtree inactive, exposure delta, input untouched (frozen + deep-equal)", () => {
    const s = deepFreeze(base()); const copy = JSON.parse(JSON.stringify(s));
    const r = simulate(s, { kind: "revoke", mandate_id: "k" }, NOW); if (!r.ok) throw new Error(r.error);
    expect(r.sim.hypothetical).toBe(true);
    expect(r.sim.simulated.nodes.g.status).toBe("revoked");
    expect(r.sim.current.nodes.g.status).toBe("active");
    expect(r.sim.diff.affected_mandates.map((x) => x.id)).toEqual(["k", "g"]);
    expect(r.sim.diff.affected_agents.map((x) => x.id).sort()).toEqual(["agent-b", "agent-c"]);   // agent-c: 4,000 (g 1,000 + j 3,000) → 3,000 (j only)
    expect(r.sim.diff.exposure_delta_cents).toBe(0);                                     // root remaining 8,000 still bounds the rest (k's 1,000 was within it)
    expect(s).toEqual(copy);
  });
  it("A revoke of a root removes its whole exposure", () => {
    const r = simulate(base(), { kind: "revoke", mandate_id: "r" }, NOW); if (!r.ok) throw new Error(r.error);
    expect(r.sim.diff.exposure_before.cents).toBe(R(8000));
    expect(r.sim.diff.exposure_after.cents).toBe(0);
    expect(r.sim.diff.exposure_delta_cents).toBe(-R(8000));
  });
  it("B lower a cap below consumed: history preserved, remaining clamps at 0, 'already consumed X above the new cap'", () => {
    const s = deepFreeze(base());
    const r = simulate(s, { kind: "lower_cap", mandate_id: "r", cap_cents: R(1500) }, NOW); if (!r.ok) throw new Error(r.error);
    expect(r.sim.simulated.nodes.r.consumed).toEqual({ ok: true, cents: R(2000) });
    expect(r.sim.simulated.nodes.r.own_remaining).toEqual({ ok: true, cents: 0 });
    expect(r.sim.diff.consumed_above_new_cap_cents).toBe(R(500));
    expect(r.sim.simulated.totals.consumed.cents).toBe(R(2000));
    expect(r.sim.simulated.totals.exposure.cents).toBe(0);
    expect(s.mandates![0].cap_cents).toBe(R(10000));
  });
  it("B rejects increases and invalid values", () => {
    expect(applyWhatIf(base(), { kind: "lower_cap", mandate_id: "r", cap_cents: R(20000) })).toEqual({ ok: false, error: "NOT_A_REDUCTION" });
    expect(applyWhatIf(base(), { kind: "lower_cap", mandate_id: "r", cap_cents: -1 })).toEqual({ ok: false, error: "INVALID_AMOUNT" });
    expect(applyWhatIf(base(), { kind: "lower_cap", mandate_id: "nope", cap_cents: 1 })).toEqual({ ok: false, error: "UNKNOWN_MANDATE" });
  });
  it("C detach: subtree unreachable from the human origin; ancestors keep consumption", () => {
    const r = simulate(base(), { kind: "detach", mandate_id: "k" }, NOW); if (!r.ok) throw new Error(r.error);
    expect(r.sim.simulated.nodes.k.status).toBe("unreachable");
    expect(r.sim.simulated.nodes.g.status).toBe("unreachable");
    expect(r.sim.simulated.nodes.r.consumed).toEqual({ ok: true, cents: R(2000) });
    expect(applyWhatIf(base(), { kind: "detach", mandate_id: "r" })).toEqual({ ok: false, error: "IS_ROOT" });
  });
  it("reset: discarding the simulation leaves the current analysis identical to a fresh one", () => {
    const s = base(); const before = analyse(s, NOW);
    simulate(s, { kind: "revoke", mandate_id: "r" }, NOW); simulate(s, { kind: "lower_cap", mandate_id: "k", cap_cents: 0 }, NOW);
    expect(analyse(s, NOW)).toEqual(before);
    expect(cloneSnapshot(s)).toEqual(s);
    expect(cloneSnapshot(s)).not.toBe(s);
  });
});

describe("Twin: isolation", () => {
  it("two snapshots never mix and the analysis is a pure function of (snapshot, instant)", () => {
    const s1 = snap([M("r", null, "agent-a", { consumed_cents: R(1000) })], { run: "synthetic-1" });
    const s2 = snap([M("r", null, "agent-a", { cap_cents: R(500) })], { run: "synthetic-2" });
    const a1 = analyse(s1, NOW); const a2 = analyse(s2, NOW); const a1b = analyse(s1, NOW);
    expect(a1.totals.exposure.cents).toBe(R(9000));
    expect(a2.totals.exposure.cents).toBe(R(500));
    expect(a1b).toEqual(a1);
    expect(a2.run).toBe("synthetic-2");
  });
  it("no module-level mutable state in src/twin (no top-level let/var, no mutable top-level containers)", () => {
    for (const f of ["model.ts", "whatif.ts", "types.ts", "index.ts"]) {
      const src = readFileSync(join(__dirname, "../src/twin", f), "utf8");
      expect(src).not.toMatch(/^(export\s+)?(let|var)\s/m);
      expect(src).not.toMatch(/^(export\s+)?const\s+\w+\s*=\s*new\s+(Map|Set|Array)/m);
      expect(src).not.toMatch(/\bfetch\(|localStorage|Date\.now\(|Math\.random\(/);
    }
  });
});

describe("Twin: money formatting via brl() (locale aware)", () => {
  it("formats integer cents as BRL in en / pt / es", async () => {
    const loc = { v: "en-US" };
    vi.resetModules();
    vi.doMock("@/i18n", () => ({ currentLocale: () => loc.v, useT: () => ({ t: (k: string) => k }) }));
    const { brl } = await import("../src/ui/kit");
    const norm = (s: string) => s.replace(/\s/g, " ");
    expect(norm(brl(123456))).toBe("R$1,234.56");
    loc.v = "pt-BR"; expect(norm(brl(123456))).toBe("R$ 1.234,56");
    loc.v = "es-ES"; expect(norm(brl(123456))).toMatch(/^1\.?234,56 (R\$|BRL)$/);
    vi.doUnmock("@/i18n");
  });
});

describe("Twin: translations", () => {
  it("every t()/tr() key used in the Twin files exists in pt and es with identical placeholders", () => {
    const files: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); } };
    walk(join(__dirname, "../src/twin")); files.push(join(__dirname, "../src/app/twin/page.tsx"));
    const keys = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\b(?:t|tr)\(\s*("(?:[^"\\]|\\.)*")/g)) keys.add(JSON.parse(m[1]));
    expect(keys.size).toBeGreaterThan(20);
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const missing: string[] = [];
    for (const k of keys) for (const l of ["pt", "es"] as const) {
      const v = twinDict[l][k]; if (v === undefined) missing.push(`${l}: ${k}`); else if (ph(v) !== ph(k)) missing.push(`${l} placeholder: ${k}`);
    }
    expect(missing).toEqual([]);
  });
});

describe("Twin: integration with a State shaped exactly like GET /api/v1/sessions/:id (no DB; built from the repo's own session constants)", () => {
  it("createSession base chain + Scenario 5 + integrated-demo authority with agent-b quarantined", () => {
    // Mirrors src/core/session.ts buildChain (root held by CHAIN_AGENTS[0], one child per chain agent, same policy) and the outcomes the repo's
    // scenarios assert: Scenario 5 executes R$ 8,000 of a shared R$ 10,000 (2 ALLOW, debited on child AND root); the integrated demo (src/demo/convergence.ts)
    // issues a root to procurement-llm with R$ 3,000 children for agent-b/agent-c, agent-b pays R$ 1,200, is quarantined (revoked), agent-c pays R$ 300.
    // SYNTHETIC ids; real field set; numbers follow the repo's constants.
    const exp = new Date(NOW + 6 * 3600_000).toISOString();
    const mk = (id: string, parent: string | null, label: string, spec: ReturnType<typeof baseSpec>, consumed = 0, revoked = false): State["mandates"][number] => ({
      id, parent_id: parent, agent_id: spec.agent_id, label, cap_cents: spec.cap_cents, per_tx_cents: spec.per_tx_cents, review_above_cents: spec.review_above_cents,
      consumed_cents: consumed, revoked, expires_at: exp, tools: spec.tools, recipients: spec.recipients, fingerprint: "synthetic" + id.slice(0, 3), alg: "EdDSA (Ed25519)" });
    const sess = [mk("s-root", null, "Session · root", baseSpec(CHAIN_AGENTS[0])), ...CHAIN_AGENTS.map((a) => mk("s-" + a, "s-root", "Session · " + a, baseSpec(a)))];
    const s5 = [mk("5-root", null, "Scenario 5 · root", baseSpec(CHAIN_AGENTS[0]), R(8000)), ...CHAIN_AGENTS.map((a) => mk("5-" + a, "5-root", "Scenario 5 · " + a, baseSpec(a), a === "agent-a" || a === "agent-b" ? R(4000) : 0))];
    const child = (a: string) => baseSpec(a, { cap_cents: R(3000), per_tx_cents: R(2000), review_above_cents: R(1500) });
    const conv = [mk("c-root", null, "Integrated demo · root", baseSpec("procurement-llm"), R(1500)), mk("c-b", "c-root", "Integrated demo · agent-b", child("agent-b"), R(1200), true), mk("c-c", "c-root", "Integrated demo · agent-c", child("agent-c"), R(300))];
    const state: State = {
      run: "s_synthetic000000", created_at: new Date(NOW - 3600_000).toISOString(),
      agents: AGENTS.map((a) => ({ id: a.id, display_name: a.name, kind: a.kind })), mandates: [...sess, ...s5, ...conv], events: [], pending_reviews: [], review_history: [],
      executed: { total_cents: R(8000) + R(1500), count: 4 }, llm: { calls: 0, est_cost_usd: 0 }, trail_intact: true, llm_configured: false,
    };
    expect(POLICY.cap).toBe(R(10000)); expect(RECIPIENTS.length).toBe(2);
    const a = analyse(state, NOW);                                  // State is accepted as a TwinSnapshot without conversion (type-checked)
    expect(a.roots.map((r) => r.id)).toEqual(["s-root", "5-root", "c-root"]);
    expect(a.totals.granted.cents).toBe(R(30000));
    expect(a.totals.consumed.cents).toBe(R(9500));
    expect(a.totals.exposure).toEqual({ cents: R(10000) + R(2000) + R(8500), partial: false, excluded: [] });
    expect(a.effects.consistent).toBe(true);
    expect(a.nodes["c-b"].status).toBe("revoked");
    expect(a.nodes["c-c"].chain_remaining).toEqual({ ok: true, cents: R(2700) });
    expect(a.nodes["5-agent-c"].chain_remaining).toEqual({ ok: true, cents: R(2000) });
    expect(a.agents.find((x) => x.id === "finance-llm")!.can_authorise).toBe(false);
    // procurement-llm: child of the session root (10,000) + child of Scenario 5 (2,000) + root of the demo (8,500) — independent roots, summed
    expect(a.agents.find((x) => x.id === "procurement-llm")!.exposure.cents).toBe(R(10000) + R(2000) + R(8500));
    const q = simulate(state, { kind: "revoke", mandate_id: "c-root" }, NOW); if (!q.ok) throw new Error(q.error);
    expect(q.sim.diff.exposure_delta_cents).toBe(-R(8500));
    expect(state.mandates.find((m) => m.id === "c-root")!.revoked).toBe(false);
  });
});
