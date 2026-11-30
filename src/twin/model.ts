/**
 * ASPEN Digital Risk Twin V0.1: deterministic exposure analysis over a session snapshot.
 * Pure functions only: no I/O, no clock (the evaluation instant `at` is an argument), no randomness, no module-level mutable state.
 * The input is never mutated. See src/twin/README.md for the mathematical premises and limitations.
 */
import type { Aggregate, AgentSummary, BlastRadius, Binding, MandateNode, Money, RootSummary, SnapMandate, Status, TwinAnalysis, TwinSnapshot, UnavailableReason } from "./types";

export const isCents = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const money = (x: unknown): Money => (isCents(x) ? { ok: true, cents: x } : { ok: false, reason: "INVALID_AMOUNT" });
const known = (cents: number): Money => ({ ok: true, cents });
const na = (reason: UnavailableReason): Money => ({ ok: false, reason });
const strList = (x: unknown): string[] | null => (Array.isArray(x) && x.every((v) => typeof v === "string") ? [...x] : null);

/** Severity used to pick the effective status along a chain (the worst one wins). */
const SEVERITY: Record<Status, number> = { active: 0, unknown: 1, expired: 2, unreachable: 3, revoked: 4 };
export const isInactive = (s: Status) => s === "revoked" || s === "expired" || s === "unreachable";

function ownStatus(m: SnapMandate, at: number): { status: Status; reasons: UnavailableReason[] } {
  if (m.revoked === true) return { status: "revoked", reasons: [] };
  if (m.sim_detached === true) return { status: "unreachable", reasons: [] };
  const exp = typeof m.expires_at === "string" ? Date.parse(m.expires_at) : NaN;
  // SENTINEL denies when expires_at < now (and the signed JWT exp, second precision, rejects at/after exp): expiry at or before `at` ⇒ expired.
  if (!Number.isNaN(exp) && exp <= at) return { status: "expired", reasons: [] };
  const reasons: UnavailableReason[] = [];
  if (typeof m.revoked !== "boolean" || Number.isNaN(exp)) reasons.push("UNKNOWN_STATUS");
  if (!strList(m.tools) || !strList(m.recipients)) reasons.push("INVALID_SCOPE");
  return { status: reasons.length ? "unknown" : "active", reasons };
}

/**
 * Analyse a snapshot at instant `at` (ms since epoch).
 * Engine facts this relies on (src/sentinel/gateway.ts, review.ts, chain.ts): an ALLOW debits `consumed_cents` on EVERY mandate of the chain
 * (leaf and all ancestors); the budget check is `amount ≤ cap − consumed` for every chain member; the per-tx limit, tools and recipients are
 * checked on the LEAF; revocation or expiry of any chain member denies.
 */
export function analyse(snap: TwinSnapshot, at: number): TwinAnalysis {
  const raw = Array.isArray(snap?.mandates) ? snap.mandates : [];
  const byId = new Map<string, SnapMandate>(); const order: string[] = [];
  raw.forEach((m, i) => {
    const id = m && typeof m.id === "string" && m.id ? m.id : `#${i}`;
    if (byId.has(id)) return;                                        // duplicate id: first wins (cannot happen with a primary key)
    byId.set(id, m); order.push(id);
  });

  // --- chains (self → … → root) ---
  const chainOf = new Map<string, { ids: string[]; broken: UnavailableReason | null }>();
  for (const id of order) {
    const ids = [id]; let broken: UnavailableReason | null = null; let cur = byId.get(id)!;
    while (cur.parent_id != null) {
      const p = cur.parent_id;
      if (typeof p !== "string" || !byId.has(p)) { broken = "MISSING_ANCESTOR"; break; }
      if (ids.includes(p)) { broken = "CYCLE"; break; }
      ids.push(p); cur = byId.get(p)!;
    }
    chainOf.set(id, { ids, broken });
  }

  const own = new Map(order.map((id) => [id, ownStatus(byId.get(id)!, at)]));
  const pendingBy = new Map<string, { c: number; n: number }>();
  for (const p of Array.isArray(snap?.pending_reviews) ? snap.pending_reviews : []) {
    if (!p || typeof p.mandate_id !== "string" || !isCents(p.amount_cents)) continue;
    const e = pendingBy.get(p.mandate_id) ?? { c: 0, n: 0 }; e.c += p.amount_cents; e.n += 1; pendingBy.set(p.mandate_id, e);
  }

  const nodes: Record<string, MandateNode> = {};
  for (const id of order) {
    const m = byId.get(id)!; const { ids, broken } = chainOf.get(id)!;
    const unavailable: UnavailableReason[] = [...own.get(id)!.reasons];
    if (!(typeof m?.id === "string" && m.id)) unavailable.push("NO_DATA");
    // effective status: the worst along the chain (closest member wins on ties)
    let status: Status = "active"; let cause: string | null = null;
    for (const cid of ids) { const s = own.get(cid)!.status; if (SEVERITY[s] > SEVERITY[status]) { status = s; cause = cid; } }
    if (broken) { unavailable.push(broken); if (!isInactive(status)) { status = "unknown"; cause = id; } }
    if (status === "unknown" && !cause) cause = id;

    const cap = money(m.cap_cents), consumed = money(m.consumed_cents), per_tx = money(m.per_tx_cents), review_above = money(m.review_above_cents);
    if (!cap.ok || !consumed.ok || !per_tx.ok || !review_above.ok) unavailable.push("INVALID_AMOUNT");
    const own_remaining: Money = cap.ok && consumed.ok ? known(Math.max(0, cap.cents - consumed.cents)) : na("INVALID_AMOUNT");
    const over_cap_cents = cap.ok && consumed.ok ? Math.max(0, consumed.cents - cap.cents) : 0;
    const tools = strList(m.tools) ?? [], recipients = strList(m.recipients) ?? [];

    let chain_remaining: Money, binding: Binding = "unknown", binding_id: string | null = null;
    if (isInactive(status)) { chain_remaining = known(0); binding = "inactive"; binding_id = cause; }
    else if (status === "unknown") chain_remaining = na(unavailable.find((r) => r !== "INVALID_AMOUNT") ?? "UNKNOWN_STATUS");
    else {
      let min = Infinity, arg: string | null = null, bad = false;
      for (const cid of ids) {                                       // self first, so a tie binds on the mandate itself
        const c = byId.get(cid)!; if (!isCents(c.cap_cents) || !isCents(c.consumed_cents)) { bad = true; break; }
        const r = Math.max(0, c.cap_cents - c.consumed_cents); if (r < min) { min = r; arg = cid; }
      }
      if (bad) { chain_remaining = na("INVALID_AMOUNT"); if (!unavailable.includes("INVALID_AMOUNT")) unavailable.push("INVALID_AMOUNT"); }
      else if (tools.length === 0 || recipients.length === 0) { chain_remaining = known(0); binding = "no_scope"; }
      else { chain_remaining = known(min); binding = arg === id ? "own_cap" : "ancestor_budget"; binding_id = arg; }
    }
    let max_single: Money = na(chain_remaining.ok ? "INVALID_AMOUNT" : chain_remaining.reason);
    if (chain_remaining.ok && (chain_remaining.cents === 0 || per_tx.ok)) {
      max_single = known(chain_remaining.cents === 0 ? 0 : Math.min(per_tx.ok ? per_tx.cents : 0, chain_remaining.cents));   // per-tx binds ONE operation, not the cumulative total
    }
    const max_single_without_review: Money = max_single.ok && (max_single.cents === 0 || review_above.ok) ? known(max_single.cents === 0 ? 0 : Math.min(review_above.ok ? review_above.cents : 0, max_single.cents)) : na(max_single.ok ? "INVALID_AMOUNT" : max_single.reason);
    const anc = ids.slice(1).map((a) => byId.get(a)!);
    const scope_anomaly = anc.some((a) => { const at2 = strList(a.tools) ?? [], ar = strList(a.recipients) ?? []; return !tools.every((x) => at2.includes(x)) || !recipients.every((x) => ar.includes(x)); });
    const pend = pendingBy.get(id);
    nodes[id] = {
      id, parent_id: typeof m.parent_id === "string" ? m.parent_id : null, agent_id: typeof m.agent_id === "string" ? m.agent_id : "", label: typeof m.label === "string" ? m.label : null,
      root_id: broken ? null : ids[ids.length - 1], depth: ids.length - 1, children: [], path: broken ? [] : [...ids].reverse(),
      own_status: own.get(id)!.status, status, status_cause: status === "active" ? null : cause, unavailable: [...new Set(unavailable)],
      cap, consumed, own_remaining, over_cap_cents, chain_remaining, max_single, max_single_without_review, binding, binding_id, per_tx, review_above,
      tools, recipients, scope_anomaly, expires_at: typeof m.expires_at === "string" ? m.expires_at : null,
      fingerprint: typeof m.fingerprint === "string" ? m.fingerprint : null, alg: typeof m.alg === "string" ? m.alg : null,
      pending_cents: pend?.c ?? 0, pending_count: pend?.n ?? 0,
    };
  }
  for (const id of order) { const n = nodes[id]; if (n.parent_id && nodes[n.parent_id] && !chainOf.get(id)!.broken) nodes[n.parent_id].children.push(id); }

  const base = { run: typeof snap?.run === "string" ? snap.run : null, at, empty: order.length === 0, nodes, order };
  const orphans = order.filter((id) => chainOf.get(id)!.broken);
  const rootIds = order.filter((id) => nodes[id].parent_id === null && !chainOf.get(id)!.broken);
  const partial0 = { ...base, roots: [], orphans, agents: [], totals: null as never, effects: null as never } as unknown as TwinAnalysis;

  const roots: RootSummary[] = rootIds.map((id) => {
    const n = nodes[id]; const sub = subtree(partial0, id);
    return { id, agent_id: n.agent_id, label: n.label, status: n.status, granted: n.cap, consumed: n.consumed,
      remaining: isInactive(n.status) ? known(0) : n.own_remaining, exposure: flow(partial0, id, new Set(sub)), mandate_ids: sub };
  });

  // agents: the snapshot's agents plus any mandate holder not listed
  const listed = Array.isArray(snap?.agents) ? snap.agents.filter((a) => a && typeof a.id === "string") : [];
  const agentIds = [...listed.map((a) => a.id), ...order.map((id) => nodes[id].agent_id).filter((a) => a && !listed.some((l) => l.id === a))];
  const agents: AgentSummary[] = [...new Set(agentIds)].map((aid) => {
    const l = listed.find((a) => a.id === aid); const mine = order.filter((id) => nodes[id].agent_id === aid);
    const usableIds = mine.filter((id) => usable(nodes[id]));
    const singles = mine.map((id) => nodes[id].max_single);
    const max_single: Money = singles.some((s) => !s.ok) && !singles.some((s) => s.ok && s.cents > 0) ? na("UNKNOWN_STATUS")
      : known(singles.reduce((a, s) => (s.ok ? Math.max(a, s.cents) : a), 0));
    return { id: aid, display_name: l?.display_name ?? aid, kind: l?.kind ?? null, known_agent: !!l, mandate_ids: mine,
      active_mandate_ids: mine.filter((id) => nodes[id].status === "active"), exposure: reachFrom(partial0, rootIds, orphans, new Set(mine)),
      max_single, can_authorise: usableIds.length > 0 };
  });

  const sumRoots = (pick: (r: RootSummary) => Money): Aggregate => {
    let cents = 0; const excluded: string[] = [...orphans];
    for (const r of roots) { const v = pick(r); if (v.ok) cents += v.cents; else excluded.push(r.id); }
    return { cents, partial: excluded.length > 0, excluded };
  };
  const consumed = sumRoots((r) => r.consumed);
  const ex = snap?.executed;
  const executed = ex && isCents(ex.total_cents) && isCents(ex.count) ? { ok: true as const, cents: ex.total_cents, count: ex.count } : { ok: false as const, reason: "NO_DATA" as const };
  const evs = Array.isArray(snap?.events) ? snap.events : [];
  const denied = evs.filter((e) => e && e.decision === "DENY");
  const pend = Object.values(nodes).reduce((a, n) => ({ c: a.c + n.pending_cents, n: a.n + n.pending_count }), { c: 0, n: 0 });

  return {
    ...base, roots, orphans, agents,
    totals: { granted: sumRoots((r) => r.granted), consumed, exposure: reachFrom(partial0, rootIds, orphans, new Set(order)),
      agents_with_authority: agents.filter((a) => a.can_authorise).length, pending_cents: pend.c, pending_count: pend.n },
    effects: {
      executed, consistent: executed.ok && !consumed.partial ? consumed.cents === executed.cents : null,
      blocked_in_window: { count: denied.length, cents_with_amount: denied.reduce((a, e) => a + (isCents(e.amount_cents) ? e.amount_cents : 0), 0), without_amount: denied.filter((e) => !isCents(e.amount_cents)).length, partial: true },
      loss: "not_modelled", preserved_value: "not_modelled",
    },
  };
}

/** A mandate that could authorise an operation right now. */
export const usable = (n: MandateNode) => n.status === "active" && n.chain_remaining.ok && n.chain_remaining.cents > 0;

/** The mandate and all its descendants (snapshot order). */
export function subtree(a: Pick<TwinAnalysis, "nodes" | "order">, id: string): string[] {
  const out = new Set<string>(); const stack = [id];
  while (stack.length) { const v = stack.pop()!; if (out.has(v) || !a.nodes[v]) continue; out.add(v); stack.push(...a.nodes[v].children); }
  return a.order.filter((x) => out.has(x));
}

/**
 * Exact remaining exposure of the tree under `v` that the candidate mandates `C` could still authorise, counting shared budgets ONCE.
 * Because every operation debits its whole chain, drawing x through mandate u consumes x from u and from each ancestor. Hence
 *   f(v) = 0                              if no candidate lies in v's subtree, or v is revoked / expired / unreachable
 *   f(v) = rem(v)                         if v is a usable candidate (it can draw its whole remaining by itself)
 *   f(v) = min(rem(v), Σ_children f(c))   otherwise
 * with rem(v) = max(0, cap − consumed). Unknown data in a relevant node ⇒ unavailable (never 0).
 */
export function flow(a: Pick<TwinAnalysis, "nodes" | "order">, v: string, C: Set<string>): Money {
  const n = a.nodes[v]; if (!n) return na("NO_DATA");
  if (!subtree(a, v).some((x) => C.has(x))) return known(0);
  if (isInactive(n.status)) return known(0);
  if (n.status === "unknown" || !n.own_remaining.ok) return na(n.status === "unknown" ? (n.unavailable[0] ?? "UNKNOWN_STATUS") : "INVALID_AMOUNT");
  if (C.has(v) && usable(n)) return known(n.own_remaining.cents);     // ancestors apply their own min on the way up
  let sum = 0;
  for (const c of n.children) { const f = flow(a, c, C); if (!f.ok) return f; sum += f.cents; }
  return known(Math.min(n.own_remaining.cents, sum));
}

function reachFrom(a: Pick<TwinAnalysis, "nodes" | "order">, rootIds: string[], orphans: string[], C: Set<string>): Aggregate {
  let cents = 0; const excluded: string[] = [];
  for (const r of rootIds) { const f = flow(a, r, C); if (f.ok) cents += f.cents; else excluded.push(r); }
  for (const o of orphans) if (C.has(o) && !isInactive(a.nodes[o].status)) excluded.push(o);   // broken chain: cannot be bounded
  return { cents, partial: excluded.length > 0, excluded };
}

/** Remaining exposure that a set of mandates could still authorise, per independent root, summed across roots only. */
export const reach = (a: TwinAnalysis, C: Set<string>): Aggregate => reachFrom(a, a.roots.map((r) => r.id), a.orphans, C);

/**
 * BLAST RADIUS = reach of authority below an entity: the mandates it holds or delegated (transitively), their holders, tools, recipients and the
 * exposure they could still authorise. It is NOT a compromise model and NOT attack propagation.
 */
export function blastRadius(a: TwinAnalysis, target: { kind: "mandate" | "agent" | "human"; id: string }): BlastRadius {
  const starts = target.kind === "human" ? a.order.filter((id) => a.nodes[id].parent_id === null || a.orphans.includes(id))
    : target.kind === "agent" ? a.order.filter((id) => a.nodes[id].agent_id === target.id) : a.nodes[target.id] ? [target.id] : [];
  const set = new Set(starts.flatMap((s) => subtree(a, s)));
  const mandates = a.order.filter((id) => set.has(id));
  const active = mandates.filter((id) => a.nodes[id].status === "active");
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  return { target, mandates, active_mandates: active, agents: uniq(mandates.map((id) => a.nodes[id].agent_id)),
    tools: uniq(active.flatMap((id) => a.nodes[id].tools)), recipients: uniq(active.flatMap((id) => a.nodes[id].recipients)), exposure: reach(a, set) };
}
