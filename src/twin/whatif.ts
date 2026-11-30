/**
 * Digital Risk Twin V0.1: non-destructive what-if analysis.
 * A simulation works on a DEEP COPY of the snapshot. It never calls an API, never revokes a real mandate, never invokes containment, never writes
 * evidence, and never rewrites consumption history. It is a HYPOTHESIS, not a mitigation that was performed. "Reset" = discard the simulation.
 */
import { analyse } from "./model";
import type { Aggregate, Money, SnapMandate, Simulation, TwinAnalysis, TwinSnapshot, WhatIf, WhatIfError } from "./types";

/** Structural deep copy (the snapshot is plain JSON data). */
export function cloneSnapshot(s: TwinSnapshot): TwinSnapshot {
  return JSON.parse(JSON.stringify(s ?? {})) as TwinSnapshot;
}

/** Applies one hypothetical change to a COPY of the snapshot. Returns an error code when the change is not meaningful. */
export function applyWhatIf(snap: TwinSnapshot, w: WhatIf): { ok: true; snapshot: TwinSnapshot } | { ok: false; error: WhatIfError } {
  const copy = cloneSnapshot(snap);
  const m: SnapMandate | undefined = (copy.mandates ?? []).find((x) => x && x.id === w.mandate_id);
  if (!m) return { ok: false, error: "UNKNOWN_MANDATE" };
  if (w.kind === "revoke") {
    if (m.revoked === true) return { ok: false, error: "ALREADY_REVOKED" };
    m.revoked = true;                                    // descendants become inactive through the effective-status rule (as revokeInTx does)
  } else if (w.kind === "lower_cap") {
    if (typeof w.cap_cents !== "number" || !Number.isSafeInteger(w.cap_cents) || w.cap_cents < 0) return { ok: false, error: "INVALID_AMOUNT" };
    if (typeof m.cap_cents !== "number" || !Number.isSafeInteger(m.cap_cents)) return { ok: false, error: "INVALID_AMOUNT" };
    if (w.cap_cents >= m.cap_cents) return { ok: false, error: "NOT_A_REDUCTION" };
    m.cap_cents = w.cap_cents;                           // consumed_cents is NOT touched: history is preserved, remaining clamps at 0
  } else {
    if (m.parent_id == null) return { ok: false, error: "IS_ROOT" };
    m.sim_detached = true;                               // the relation to the parent is removed: the subtree loses its path to the human origin
  }
  return { ok: true, snapshot: copy };
}

const same = (a: Money, b: Money) => a.ok === b.ok && (a.ok ? a.cents === (b as { cents: number }).cents : a.reason === (b as { reason: string }).reason);
const sameAgg = (a: Aggregate, b: Aggregate) => a.cents === b.cents && a.partial === b.partial;

/** CURRENT vs SIMULATED, both evaluated at the same instant `at`. The input snapshot is never modified. */
export function simulate(snap: TwinSnapshot, w: WhatIf, at: number): { ok: true; sim: Simulation } | { ok: false; error: WhatIfError } {
  const r = applyWhatIf(snap, w); if (!r.ok) return r;
  const current = analyse(snap, at), simulated = analyse(r.snapshot, at);
  return { ok: true, sim: { hypothetical: true, action: w, current, simulated, diff: compare(current, simulated, w) } };
}

export function compare(current: TwinAnalysis, simulated: TwinAnalysis, w?: WhatIf): Simulation["diff"] {
  const before = current.totals.exposure, after = simulated.totals.exposure;
  const affected_mandates = current.order.filter((id) => {
    const a = current.nodes[id], b = simulated.nodes[id];
    return b && (a.status !== b.status || !same(a.chain_remaining, b.chain_remaining) || !same(a.cap, b.cap));
  }).map((id) => ({ id, before: current.nodes[id].status, after: simulated.nodes[id].status, chain_before: current.nodes[id].chain_remaining,
    chain_after: simulated.nodes[id].chain_remaining, path: current.nodes[id].path }));
  const affected_agents = current.agents.filter((a) => { const b = simulated.agents.find((x) => x.id === a.id); return b && !sameAgg(a.exposure, b.exposure); })
    .map((a) => ({ id: a.id, before: a.exposure, after: simulated.agents.find((x) => x.id === a.id)!.exposure }));
  const t = w && w.kind === "lower_cap" ? simulated.nodes[w.mandate_id] : undefined;
  return {
    exposure_before: before, exposure_after: after,
    exposure_delta_cents: before.partial || after.partial ? null : after.cents - before.cents,
    affected_mandates, affected_agents, consumed_above_new_cap_cents: t ? t.over_cap_cents : 0,
  };
}
