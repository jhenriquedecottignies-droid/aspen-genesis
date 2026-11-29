import type { Sql } from "../core/db";
import { detect, RULES, WINDOW_MS, violations, type Ev } from "./detect";
import { QUARANTINE_SCOPE } from "./quarantine";

/** Reads ONE session. Alerts are derived on each read from the recorded events (nothing stored, nothing invented) and cite their evidence. */
export async function loadImmune(sql: Sql, run: string) {
  const [r] = await sql`SELECT id FROM runs WHERE id = ${run}`; if (!r) return null;
  const rows = await sql`SELECT id, ts, kind, agent_id, decision, reason_code FROM events WHERE run_id = ${run} ORDER BY id`;
  const events: Ev[] = rows.map((e) => ({ id: Number(e.id), ts: new Date(e.ts).toISOString(), kind: e.kind, agent_id: e.agent_id, decision: e.decision, reason_code: e.reason_code }));
  const agents = await sql`SELECT id, display_name, kind FROM agents WHERE run_id = ${run} ORDER BY id`;
  const ms = await sql`SELECT id, parent_id, agent_id, label, revoked, created_at FROM mandates WHERE run_id = ${run} ORDER BY created_at, id`;
  const alerts = detect(events); const viol = violations(events);
  const heldBy = (a: string) => ms.filter((m) => m.agent_id === a);
  // Historical vs current: the classification of a containment is fixed at the moment it happened. Mandates issued to the agent AFTER that moment are reported
  // separately (issued_after_containment) and never change whether the containment was complete or partial.
  const posture = agents.map((a) => {
    const held = heldBy(a.id as string);
    const shared = (m: { id: string }) => ms.some((k) => k.parent_id === m.id && k.agent_id !== a.id);
    const qs = events.filter((e) => e.kind === "quarantine" && e.agent_id === a.id);
    const last = qs[qs.length - 1] ?? null; const cut = last ? new Date(last.ts).getTime() : null;
    const atTime = cut === null ? [] : held.filter((m) => new Date(m.created_at as string).getTime() <= cut);
    const left = atTime.filter((m) => !m.revoked);                                           // addressed by the containment but still active: shared authority that was NOT revoked
    const containment = last ? { status: (left.length ? "partial" : "complete") as "partial" | "complete", at_event: last.id,
      still_active_shared: left.map((m) => ({ id: m.id as string, label: m.label as string | null })) } : null;
    return { agent_id: a.id as string, display_name: a.display_name as string, kind: a.kind as string,
      violations: viol.filter((v) => v.agent_id === a.id).length, alerts: alerts.filter((x) => x.agent_id === a.id).length,
      mandates: held.map((m) => ({ id: m.id as string, label: m.label as string | null, revoked: m.revoked as boolean, shared: shared(m as { id: string }) })),
      containment,
      issued_after_containment: cut === null ? 0 : held.filter((m) => new Date(m.created_at as string).getTime() > cut && !m.revoked).length,
      quarantined: containment?.status === "complete" && held.every((m) => m.revoked || new Date(m.created_at as string).getTime() > (cut ?? 0)),   // kept for compatibility: complete containment of what existed
      partial: containment?.status === "partial",
      active_mandates: held.filter((m) => !m.revoked).length };
  });
  return { session: run, window_minutes: WINDOW_MS / 60000, rules: RULES.map(({ id, title, description, severity, threshold }) => ({ id, title, description, severity, threshold })),
    alerts, posture, counts: { events: events.length, violations: viol.length, alerts: alerts.length, open_alerts: alerts.filter((a) => a.status === "open").length,
      quarantines: new Set(events.filter((e) => e.kind === "quarantine").map((e) => e.agent_id)).size },
    notes: ["A refusal is not automatically an attack: only policy violations count, and BUDGET_EXCEEDED does not.", "An alert is a signal for a human to review, not proof of malicious intent; rules are fixed and visible.",
      "Containment is supervised: nothing is revoked unless a human confirms it.", QUARANTINE_SCOPE] };
}
