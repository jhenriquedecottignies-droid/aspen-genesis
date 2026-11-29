import type { Sql, Tx } from "../core/db";
import { logEventTx } from "../core/events";
import { revokeInTx } from "../passport/mandates";
import { detect, type Ev } from "./detect";

export type Shared = { id: string; label: string | null; shared_with: string[] };
export type QuarantineResult =
  | { http: 404; error: "AGENT_NOT_FOUND" }
  | { http: 422; error: "ALERT_NOT_FOUND" | "ALERT_AGENT_MISMATCH"; message: string }
  | { http: 409; error: "SHARED_AUTHORITY_REQUIRES_CONFIRMATION" | "NO_MANDATES"; skipped_shared: Shared[] }
  | { http: 503; error: "CONTAINMENT_NOT_APPLIED"; message: string; retryable: true; cause: string }
  | { http: 200; already_contained: boolean; revoked: { id: string; label: string | null; cascade: number }[]; skipped_shared: Shared[]; collateral_agents: string[]; scope: string;
      evidence: { recorded: boolean; event_ids: number[] } };

export const QUARANTINE_SCOPE = "Revokes the mandates this agent holds (and everything delegated from them) in THIS session. It does not rotate or disable the agent's credential and does not affect any capability outside ASPEN.";
/** Test hooks (never set in production code). `beforeEvidence` runs after the revocation and before the evidence is written, inside the transaction. */
export type QuarantineDeps = { beforeEvidence?: (tx: Tx) => Promise<void> | void; afterEvidence?: (tx: Tx) => Promise<void> | void };

/**
 * Supervised Digital Quarantine. IMMUNE decides WHAT to contain (policy); PASSPORT revokes (`revokeInTx`, the only revocation implementation);
 * the evidence is written in the SAME transaction, so a containment is either fully applied AND recorded, or not applied at all.
 *  - Session scoped; collateral-free by default (mandates whose tree contains OTHER agents are reported as skipped unless `include_shared`).
 *  - Idempotent: repeating the request changes nothing and records nothing.
 *  - Concurrency: serialized per session by an advisory lock; rows are locked in ascending id order (the SENTINEL order), so an in-flight action either
 *    commits before the revocation or is refused after it.
 *  - Failure of the evidence write rolls the revocation back and answers 503 CONTAINMENT_NOT_APPLIED (explicit, retryable). This is the DECISION recorded for
 *    review: the system never reports a containment whose evidence is missing. Trade-off: if the evidence store is failing, containment is unavailable
 *    until it recovers; SENTINEL keeps enforcing every existing mandate meanwhile.
 *  - If `alert_id` is given it must be a REAL alert of this session for the SAME agent, so the trail can never cite an alert that did not exist.
 */
export async function quarantine(sql: Sql, run: string, agentId: string, opts: { include_shared?: boolean; alert_id?: string } = {}, deps: QuarantineDeps = {}): Promise<QuarantineResult> {
  try {
    return await sql.begin(async (tx): Promise<QuarantineResult> => {
      await tx`SELECT pg_advisory_xact_lock(hashtext(${run + ":quarantine"}))`;
      const [ag] = await tx`SELECT 1 FROM agents WHERE run_id = ${run} AND id = ${agentId}`;
      if (!ag) return { http: 404, error: "AGENT_NOT_FOUND" };
      if (opts.alert_id) {
        const rows = await tx`SELECT id, ts, kind, agent_id, decision, reason_code FROM events WHERE run_id = ${run} ORDER BY id`;
        const evs: Ev[] = rows.map((e) => ({ id: Number(e.id), ts: new Date(e.ts).toISOString(), kind: e.kind, agent_id: e.agent_id, decision: e.decision, reason_code: e.reason_code }));
        const al = detect(evs).find((a) => a.id === opts.alert_id);
        if (!al) return { http: 422, error: "ALERT_NOT_FOUND", message: "No such alert exists in this session." };
        if (al.agent_id !== agentId) return { http: 422, error: "ALERT_AGENT_MISMATCH", message: "That alert is about a different agent." };
      }
      const ms = (await tx`SELECT id, parent_id, agent_id, label, revoked FROM mandates WHERE run_id = ${run}`) as unknown as { id: string; parent_id: string | null; agent_id: string; label: string | null; revoked: boolean }[];
      const held = ms.filter((m) => m.agent_id === agentId);
      if (held.length === 0) return { http: 409, error: "NO_MANDATES", skipped_shared: [] };
      const byId = new Map(ms.map((m) => [m.id, m]));
      const tree = (id: string) => { const s = new Set([id]); let g = true; while (g) { g = false; for (const m of ms) if (m.parent_id && s.has(m.parent_id) && !s.has(m.id)) { s.add(m.id); g = true; } } return s; };
      const todo: { id: string; label: string | null }[] = []; const skipped: Shared[] = []; const collateral = new Set<string>();
      for (const m of held) {
        const t = tree(m.id); const others = Array.from(new Set(Array.from(t).map((i) => byId.get(i)!.agent_id).filter((a) => a !== agentId)));
        if (others.length && !opts.include_shared) { if (!m.revoked) skipped.push({ id: m.id, label: m.label, shared_with: others }); continue; }
        if (Array.from(t).every((i) => byId.get(i)!.revoked)) continue;
        others.forEach((o) => collateral.add(o));
        todo.push({ id: m.id, label: m.label });
      }
      if (todo.length === 0) {
        if (skipped.length) return { http: 409, error: "SHARED_AUTHORITY_REQUIRES_CONFIRMATION", skipped_shared: skipped };
        return { http: 200, already_contained: true, revoked: [], skipped_shared: skipped, collateral_agents: [], scope: QUARANTINE_SCOPE, evidence: { recorded: true, event_ids: [] } };
      }
      const changed = await revokeInTx(tx, todo.map((x) => x.id), { run });                         // PASSPORT: the canonical revocation
      await deps.beforeEvidence?.(tx);
      const revoked = todo.map((x) => ({ id: x.id, label: x.label, cascade: 0 }));
      const sub = (id: string) => tree(id);
      for (const r of revoked) r.cascade = changed.filter((c) => sub(r.id).has(c.id)).length;
      const event_ids: number[] = [];
      for (const r of revoked)
        event_ids.push(await logEventTx(tx, { run_id: run, kind: "quarantine", agent_id: agentId, decision: "ALLOW", reason_code: "QUARANTINE_APPLIED", source: "human_authority", mandate_id: r.id,
          summary: `supervised quarantine of ${agentId}: revoked ${r.cascade} mandate(s) from ${r.label ?? r.id.slice(0, 8)}` + (opts.alert_id ? ` · alert ${opts.alert_id}` : "") +
            (skipped.length ? ` · NOT revoked (shared authority): ${skipped.map((s) => s.label ?? s.id.slice(0, 8)).join(", ")}` : "") +
            (collateral.size ? ` · collateral: ${Array.from(collateral).join(", ")}` : "") }));
      await deps.afterEvidence?.(tx);                                                                 // test hook: a failure here must undo BOTH the revocation and the evidence
      return { http: 200, already_contained: false, revoked, skipped_shared: skipped, collateral_agents: Array.from(collateral), scope: QUARANTINE_SCOPE, evidence: { recorded: true, event_ids } };
    });
  } catch (e) {
    // `cause` is only a database error code or an error name (never a message, a value or a credential): it makes a rolled-back containment diagnosable.
    const cause = String((e as { code?: string; name?: string })?.code ?? (e as { name?: string })?.name ?? "UNKNOWN").slice(0, 40);
    return { http: 503, error: "CONTAINMENT_NOT_APPLIED", retryable: true, cause, message: "The containment could not be applied together with its evidence, so nothing was changed. Try again." };
  }
}
