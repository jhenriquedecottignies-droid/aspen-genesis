import type { Sql } from "../core/db";
import { logEvent } from "../core/events";

export type QuarantineResult =
  | { http: 404; error: "AGENT_NOT_FOUND" }
  | { http: 409; error: "SHARED_AUTHORITY_REQUIRES_CONFIRMATION" | "NO_MANDATES"; skipped_shared: Shared[] }
  | { http: 200; already_contained: boolean; revoked: { id: string; label: string | null; cascade: number }[]; skipped_shared: Shared[]; collateral_agents: string[]; scope: string };
export type Shared = { id: string; label: string | null; shared_with: string[] };

export const QUARANTINE_SCOPE = "Revokes the mandates this agent holds (and everything delegated from them) in THIS session. It does not rotate or disable the agent's credential and does not affect any capability outside ASPEN.";

/**
 * Supervised Digital Quarantine (PASSPORT revocation). Safety properties:
 *  - Session scoped: only mandates of `run` are read or changed.
 *  - Collateral-free by default: a mandate whose delegation tree contains OTHER agents (shared authority, e.g. the budget root) is NOT revoked unless
 *    `include_shared` is set explicitly; it is reported back as skipped.
 *  - Idempotent: repeating the request changes nothing and records no second event.
 *  - Concurrency: serialized per session by an advisory lock; rows are locked in ascending id order (the same order the gateway uses), so an
 *    in-flight action either commits before the revocation or is refused after it.
 */
export async function quarantine(sql: Sql, run: string, agentId: string, opts: { include_shared?: boolean; alert_id?: string } = {}): Promise<QuarantineResult> {
  const res = await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${run + ":quarantine"}))`;
    const [ag] = await tx`SELECT 1 FROM agents WHERE run_id = ${run} AND id = ${agentId}`;
    if (!ag) return { http: 404 as const, error: "AGENT_NOT_FOUND" as const };
    const ms = (await tx`SELECT id, parent_id, agent_id, label, revoked FROM mandates WHERE run_id = ${run}`) as unknown as { id: string; parent_id: string | null; agent_id: string; label: string | null; revoked: boolean }[];
    const held = ms.filter((m) => m.agent_id === agentId);
    if (held.length === 0) return { http: 409 as const, error: "NO_MANDATES" as const, skipped_shared: [] as Shared[] };
    const tree = (id: string) => { const s = new Set([id]); let g = true; while (g) { g = false; for (const m of ms) if (m.parent_id && s.has(m.parent_id) && !s.has(m.id)) { s.add(m.id); g = true; } } return s; };
    const byId = new Map(ms.map((m) => [m.id, m]));
    const todo: { id: string; label: string | null; ids: string[] }[] = []; const skipped: Shared[] = []; const collateral = new Set<string>();
    for (const m of held) {
      const t = tree(m.id); const others = Array.from(new Set(Array.from(t).map((i) => byId.get(i)!.agent_id).filter((a) => a !== agentId)));
      if (others.length && !opts.include_shared) { if (!m.revoked) skipped.push({ id: m.id, label: m.label, shared_with: others }); continue; }
      const pending = Array.from(t).filter((i) => !byId.get(i)!.revoked);
      if (pending.length === 0) continue;
      others.forEach((o) => collateral.add(o));
      todo.push({ id: m.id, label: m.label, ids: pending });
    }
    if (todo.length === 0) {
      if (skipped.length) return { http: 409 as const, error: "SHARED_AUTHORITY_REQUIRES_CONFIRMATION" as const, skipped_shared: skipped };
      return { http: 200 as const, already_contained: true, revoked: [], skipped_shared: skipped, collateral_agents: [], scope: QUARANTINE_SCOPE };
    }
    const all = Array.from(new Set(todo.flatMap((x) => x.ids))).sort();
    await tx`SELECT id FROM mandates WHERE id = ANY(${all}::uuid[]) ORDER BY id FOR UPDATE`;
    await tx`UPDATE mandates SET revoked = true WHERE id = ANY(${all}::uuid[])`;
    return { http: 200 as const, already_contained: false, revoked: todo.map((x) => ({ id: x.id, label: x.label, cascade: x.ids.length })), skipped_shared: skipped,
      collateral_agents: Array.from(collateral), scope: QUARANTINE_SCOPE };
  }) as QuarantineResult;
  if (res.http === 200 && !res.already_contained) {
    for (const r of res.revoked)
      await logEvent(sql, { run_id: run, kind: "quarantine", agent_id: agentId, decision: "ALLOW", reason_code: "QUARANTINE_APPLIED", source: "human_authority", mandate_id: r.id,
        summary: `supervised quarantine of ${agentId}: revoked ${r.cascade} mandate(s) from ${r.label ?? r.id.slice(0, 8)}` + (opts.alert_id ? ` · alert ${opts.alert_id}` : "") +
          (res.skipped_shared.length ? ` · NOT revoked (shared authority): ${res.skipped_shared.map((s) => s.label ?? s.id.slice(0, 8)).join(", ")}` : "") +
          (res.collateral_agents.length ? ` · collateral: ${res.collateral_agents.join(", ")}` : "") });
  }
  return res;
}
