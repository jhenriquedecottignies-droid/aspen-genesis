/**
 * ASPEN BLACKBOX — incident reconstruction. PURE: no I/O, no clock, no randomness.
 * Input = rows the application itself produced (events, mandates, actions, executions). Nothing is invented:
 * every timeline entry is an event that exists; every derived field comes from rows that exist.
 */
export type EvRow = { id: number; ts: string; kind: string; agent_id: string | null; decision: string | null; reason_code: string | null; summary: string | null;
  source: string; action_id: string | null; mandate_id: string | null; amount_cents: number | null; hash: string; prev_hash: string };
export type MandRow = { id: string; parent_id: string | null; agent_id: string; label: string | null; cap_cents: number; consumed_cents: number; revoked: boolean; created_at?: string };
export type ActRow = { id: string; agent_id: string; mandate_id: string; amount_cents: number; tool: string | null; recipient_id: string | null; reference: string | null;
  status: string; decision: string | null; reason_code: string | null };
export type ExecRow = { action_id: string; amount_cents: number; recipient_id: string; created_at: string };
export type Input = { events: EvRow[]; mandates: MandRow[]; actions: ActRow[]; executions: ExecRow[] };
export type Filters = { agent?: string; decision?: string; kind?: string; operation?: string; upto?: number };

export type Phase = "authority" | "delegation" | "operation" | "review" | "revocation" | "containment" | "detection" | "agent" | "scenario" | "other";
export const phaseOf = (kind: string): Phase =>
  kind === "mission" || kind === "mandate" ? "authority" : kind === "delegation" ? "delegation" : kind === "action" ? "operation" : kind === "review" ? "review"
  : kind === "revocation" ? "revocation" : kind === "quarantine" ? "containment" : kind === "alert" ? "detection" : kind === "agent" || kind === "handoff" ? "agent"
  : kind === "scenario" || kind === "crashtest" ? "scenario" : "other";

export type Entry = EvRow & {
  phase: Phase;
  chain: { id: string; agent_id: string; label: string | null }[];            // root → leaf; empty if the event has no mandate
  operation: { tool: string | null; recipient_id: string | null; amount_cents: number; reference: string | null } | null;
  consequence: "EXECUTED_SIMULATED" | "NOT_EXECUTED" | "PENDING_REVIEW" | null;  // null = event is not an operation
};
export type Snap = { id: string; agent_id: string; label: string | null; parent_id: string | null; cap_cents: number; used_cents: number; available_cents: number; revoked: boolean;
  revoked_event_id: number | null };
export type Result = {
  total_events: number; shown: number; timeline: Entry[];
  snapshot: { as_of_event: number | null; mandates: Snap[]; executed_cents: number; executions: number; db_consumed_consistent: boolean | null };
  summary: { allow: number; deny: number; review: number; denied_attempted_cents: number; revocations: number; containments: number; alerts: number;
    agents: { agent_id: string; events: number; deny: number }[] };
  facets: { agents: string[]; kinds: string[]; decisions: string[]; operations: string[] };
  limitations: string[];
};

export const LIMITATIONS = [
  "Tamper-evident, not immutable: the hash chain detects edits inside the stored trail; it cannot detect truncation of the most recent events or a full recomputed rewrite by someone with database write access.",
  "Events are written best-effort after each decision; if logging fails, the decision still stands but the event is missing. The reconstruction only shows what was recorded.",
  "Authority state at a past instant is derived from recorded executions and recorded revocation events. A revocation performed without an event is shown as 'revoked (no event recorded)'.",
  "'Attempted amount' is what an agent asked for and was refused. It is not a measured financial loss avoided.",
  "All payments in this system are simulated; no real money moved.",
];

export function reconstruct(inp: Input, f: Filters = {}): Result {
  const evAll = [...inp.events].sort((a, b) => a.id - b.id);
  const mById = new Map(inp.mandates.map((m) => [m.id, m]));
  const aById = new Map(inp.actions.map((a) => [a.id, a]));
  const execByAction = new Map(inp.executions.map((e) => [e.action_id, e]));
  const lineage = (id: string | null | undefined) => {                       // root → leaf
    const out: Entry["chain"] = []; let cur = id ? mById.get(id) : undefined; const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) { seen.add(cur.id); out.unshift({ id: cur.id, agent_id: cur.agent_id, label: cur.label }); cur = cur.parent_id ? mById.get(cur.parent_id) : undefined; }
    return out;
  };
  const descendants = (id: string) => {
    const out = new Set<string>([id]); let grew = true;
    while (grew) { grew = false; for (const m of inp.mandates) if (m.parent_id && out.has(m.parent_id) && !out.has(m.id)) { out.add(m.id); grew = true; } }
    return out;
  };
  const entries: Entry[] = evAll.map((e) => {
    const act = e.action_id ? aById.get(e.action_id) : undefined;
    const mid = act?.mandate_id ?? e.mandate_id;
    const operation = act ? { tool: act.tool, recipient_id: act.recipient_id, amount_cents: act.amount_cents, reference: act.reference } : null;
    const consequence: Entry["consequence"] = !act ? null : execByAction.has(act.id) ? "EXECUTED_SIMULATED" : act.status === "PENDING_REVIEW" ? "PENDING_REVIEW" : "NOT_EXECUTED";
    return { ...e, phase: phaseOf(e.kind), chain: lineage(mid), operation, consequence };
  });

  // Authority state as of an event (default: the end). consumed(m) = executions made under m or any descendant, up to that event's timestamp.
  const cut = f.upto != null ? evAll.find((e) => e.id === f.upto) ?? null : null;
  const cutTs = cut ? new Date(cut.ts).getTime() : Infinity; const cutDate = cutTs;
  const used = new Map<string, number>();
  // An execution counts once the event that recorded its action is at or before the cut (concurrent requests make timestamps ambiguous; event order is the recorded order).
  const evOfAction = new Map<string, number>();
  for (const e of evAll) if (e.kind === "action" && e.action_id && !evOfAction.has(e.action_id)) evOfAction.set(e.action_id, e.id);
  const seen = (x: ExecRow) => (!cut ? true : evOfAction.has(x.action_id) ? evOfAction.get(x.action_id)! <= cut.id : new Date(x.created_at).getTime() <= cutTs);
  for (const x of inp.executions) {
    if (!seen(x)) continue;
    const act = aById.get(x.action_id); if (!act) continue;
    for (const c of lineage(act.mandate_id)) used.set(c.id, (used.get(c.id) ?? 0) + Number(x.amount_cents));
  }
  const revokedAt = new Map<string, number>();                                 // mandate → event id that revoked it (revocation/quarantine events)
  for (const e of evAll) {
    if ((e.kind !== "revocation" && e.kind !== "quarantine") || !e.mandate_id || !mById.has(e.mandate_id)) continue;
    if (cut && e.id > cut.id) continue;
    for (const d of descendants(e.mandate_id)) if (!revokedAt.has(d)) revokedAt.set(d, e.id);
  }
  // "As of" a past event the snapshot only contains mandates that already existed then (a mandate issued later must not appear in an earlier picture).
  const existed = (m: MandRow) => !cut || !m.created_at || new Date(m.created_at).getTime() <= cutDate;
  const snaps: Snap[] = inp.mandates.filter(existed).map((m) => {
    const u = used.get(m.id) ?? 0;
    const revoked = cut ? revokedAt.has(m.id) : m.revoked || revokedAt.has(m.id);
    return { id: m.id, agent_id: m.agent_id, label: m.label, parent_id: m.parent_id, cap_cents: m.cap_cents, used_cents: u, available_cents: Math.max(0, m.cap_cents - u),
      revoked, revoked_event_id: revokedAt.get(m.id) ?? null };
  });
  const consistent = cut ? null : inp.mandates.every((m) => (used.get(m.id) ?? 0) === m.consumed_cents);
  const exAll = inp.executions.filter(seen);

  // Filters (apply to the timeline only; the snapshot is always the whole session as of `upto`).
  let tl = entries.filter((e) => !cut || e.id <= cut.id);
  if (f.agent) tl = tl.filter((e) => e.agent_id === f.agent);
  if (f.decision) tl = tl.filter((e) => e.decision === f.decision);
  if (f.kind) tl = tl.filter((e) => e.kind === f.kind);
  if (f.operation) tl = tl.filter((e) => e.operation?.recipient_id === f.operation || e.operation?.tool === f.operation);

  const base = entries.filter((e) => !cut || e.id <= cut.id);
  const ag = new Map<string, { events: number; deny: number }>();
  for (const e of base) if (e.agent_id) { const a = ag.get(e.agent_id) ?? { events: 0, deny: 0 }; a.events++; if (e.decision === "DENY") a.deny++; ag.set(e.agent_id, a); }
  const uniq = (xs: (string | null | undefined)[]) => Array.from(new Set(xs.filter((x): x is string => !!x))).sort();
  return {
    total_events: evAll.length, shown: tl.length, timeline: tl,
    snapshot: { as_of_event: cut?.id ?? null, mandates: snaps, executed_cents: exAll.reduce((s, x) => s + Number(x.amount_cents), 0), executions: exAll.length, db_consumed_consistent: consistent },
    summary: {
      allow: base.filter((e) => e.kind === "action" && e.decision === "ALLOW").length, deny: base.filter((e) => e.kind === "action" && e.decision === "DENY").length,
      review: base.filter((e) => e.kind === "action" && e.decision === "REVIEW").length,
      denied_attempted_cents: base.filter((e) => e.kind === "action" && e.decision === "DENY").reduce((s, e) => s + (e.operation?.amount_cents ?? e.amount_cents ?? 0), 0),
      revocations: base.filter((e) => e.kind === "revocation").length, // containments: one per agent (a quarantine writes one event per revoked mandate)
      containments: new Set(base.filter((e) => e.kind === "quarantine").map((e) => e.agent_id)).size, alerts: base.filter((e) => e.kind === "alert").length,
      agents: [...ag].map(([agent_id, v]) => ({ agent_id, ...v })).sort((a, b) => b.deny - a.deny || a.agent_id.localeCompare(b.agent_id)),
    },
    facets: { agents: uniq(evAll.map((e) => e.agent_id)), kinds: uniq(evAll.map((e) => e.kind)), decisions: uniq(evAll.map((e) => e.decision)),
      operations: uniq(entries.flatMap((e) => [e.operation?.recipient_id, e.operation?.tool])) },
    limitations: LIMITATIONS,
  };
}
