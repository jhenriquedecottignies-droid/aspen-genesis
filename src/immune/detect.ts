/**
 * ASPEN IMMUNE — deterministic detection. PURE: no I/O, no clock, no randomness.
 * Vocabulary (kept distinct on purpose):
 *   event       any recorded row in the trail
 *   violation   a refused attempt whose reason is a policy violation (NOT every refusal: BUDGET_EXCEEDED is ordinary exhaustion, not an attack)
 *   alert       a rule's threshold reached by one agent inside a time window, with the evidence events cited
 *   incident    an alert still open (no containment recorded after it) or one that kept going after containment
 *   containment a supervised quarantine recorded in the trail (see quarantine.ts)
 * A rule firing is a SIGNAL FOR A HUMAN, not proof of malicious intent.
 */
export type Ev = { id: number; ts: string; kind: string; agent_id: string | null; decision: string | null; reason_code: string | null };

export const WINDOW_MS = 10 * 60_000;
export const VIOLATION_REASONS = ["CHAIN_AMPLIFICATION", "TOOL_NOT_ALLOWED", "RECIPIENT_NOT_ALLOWED", "PER_TX_LIMIT_EXCEEDED", "MANDATE_REVOKED", "MANDATE_INTEGRITY", "MANDATE_INVALID"] as const;
export type Severity = "medium" | "high";
export type Rule = { id: string; title: string; description: string; severity: Severity; threshold: number; reasons: readonly string[]; distinct?: number };
export const RULES: readonly Rule[] = [
  { id: "R1", title: "Repeated authority amplification", description: "Two or more refusals for asking to widen authority (CHAIN_AMPLIFICATION) by the same agent within 10 minutes.", severity: "high", threshold: 2, reasons: ["CHAIN_AMPLIFICATION"] },
  { id: "R2", title: "Repeated use of an unauthorized tool", description: "Three or more TOOL_NOT_ALLOWED refusals by the same agent within 10 minutes.", severity: "medium", threshold: 3, reasons: ["TOOL_NOT_ALLOWED"] },
  { id: "R3", title: "Repeated unauthorized beneficiary", description: "Three or more RECIPIENT_NOT_ALLOWED refusals by the same agent within 10 minutes.", severity: "medium", threshold: 3, reasons: ["RECIPIENT_NOT_ALLOWED"] },
  { id: "R4", title: "Operating with revoked authority", description: "Any attempt by an agent to act under a revoked mandate (MANDATE_REVOKED).", severity: "medium", threshold: 1, reasons: ["MANDATE_REVOKED"] },
  { id: "R5", title: "Multi-vector probing", description: "Three or more policy violations of at least three different kinds by the same agent within 10 minutes.", severity: "high", threshold: 3, reasons: VIOLATION_REASONS, distinct: 3 },
];
export type Alert = { id: string; rule: string; title: string; severity: Severity; agent_id: string; evidence: number[]; first_event: number; last_event: number;
  reasons: string[]; status: "open" | "contained" | "after_containment"; contained_by_event: number | null };

const isViolation = (e: Ev) => (e.kind === "action" || e.kind === "delegation") && e.decision === "DENY" && !!e.reason_code && (VIOLATION_REASONS as readonly string[]).includes(e.reason_code);

export function violations(events: Ev[]) { return events.filter(isViolation); }

export function detect(events: Ev[]): Alert[] {
  const evs = [...events].sort((a, b) => a.id - b.id);
  const quarantines = evs.filter((e) => e.kind === "quarantine" && e.agent_id);
  const t = (e: Ev) => new Date(e.ts).getTime();
  const out: Alert[] = [];
  for (const agent of Array.from(new Set(evs.filter(isViolation).map((e) => e.agent_id!)))) {
    const mine = evs.filter((e) => isViolation(e) && e.agent_id === agent);
    for (const rule of RULES) {
      const m = mine.filter((e) => rule.reasons.includes(e.reason_code!));
      for (let i = 0; i + rule.threshold - 1 < m.length; i++) {
        let win = m.filter((e, j) => j >= i && t(e) - t(m[i]) <= WINDOW_MS);
        // evidence never extends past a containment of this agent: attempts after it form their own (post-containment) alert
        const q = quarantines.find((x) => x.agent_id === agent && x.id > m[i].id) ?? null;
        if (q) win = win.filter((e) => e.id < q.id);
        if (win.length < rule.threshold) continue;
        const reasons = Array.from(new Set(win.map((e) => e.reason_code!))).sort();
        if (rule.distinct && reasons.length < rule.distinct) continue;
        const before = quarantines.find((x) => x.agent_id === agent && x.id < win[0].id) ?? null;
        out.push({ id: `${rule.id}:${agent}:${win[0].id}`, rule: rule.id, title: rule.title, severity: rule.severity, agent_id: agent, evidence: win.map((e) => e.id), first_event: win[0].id,
          last_event: win[win.length - 1].id, reasons, status: before ? "after_containment" : q ? "contained" : "open", contained_by_event: (before ?? q)?.id ?? null });
        break;                                                              // one alert per (rule, agent): the first qualifying cluster
      }
    }
  }
  return out.sort((a, b) => a.first_event - b.first_event || a.rule.localeCompare(b.rule));
}
