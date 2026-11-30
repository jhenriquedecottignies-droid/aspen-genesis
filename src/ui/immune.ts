"use client";
import { useCallback, useEffect, useState } from "react";
import { tr } from "@/i18n";
import { useSession } from "./session";
import type { Alert } from "../immune/detect";

export type Posture = { agent_id: string; display_name: string; kind: string; violations: number; alerts: number; quarantined: boolean; partial: boolean; active_mandates: number; issued_after_containment: number; containment: { status: "complete" | "partial"; at_event: number; still_active_shared: { id: string; label: string | null }[] } | null;
  mandates: { id: string; label: string | null; revoked: boolean; shared: boolean }[] };
export type Immune = { session: string; window_minutes: number; rules: { id: string; title: string; description: string; severity: string; threshold: number }[]; alerts: Alert[]; posture: Posture[];
  counts: { events: number; violations: number; alerts: number; open_alerts: number; quarantines: number }; notes: string[] };
export type QResult = { http: number; error?: string; message?: string; evidence?: { recorded: boolean; event_ids: number[] }; already_contained?: boolean; revoked?: { id: string; label: string | null; cascade: number }[]; skipped_shared?: { id: string; label: string | null; shared_with: string[] }[]; collateral_agents?: string[] };

export function useImmune() {
  const { run, state, refresh } = useSession();
  const [data, setData] = useState<Immune | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const n = state?.events.length ?? 0;
  const load = useCallback(async () => {
    if (!run) return;
    try { const r = await fetch(`/api/v1/sessions/${run}/immune`); if (!r.ok) throw new Error(); setData(await r.json()); setErr(null); } catch { setErr(tr("Could not load detection results.")); }
  }, [run]);
  useEffect(() => { void load(); }, [load, n]);
  const contain = useCallback(async (agent_id: string, opts: { alert_id?: string; include_shared?: boolean } = {}): Promise<QResult | null> => {
    if (!run) return null; setBusy(true);
    try { const r = await fetch(`/api/v1/sessions/${run}/quarantine`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agent_id, ...opts }) }); const j = await r.json().catch(() => ({})); return { ...j, http: r.status } as QResult; }
    catch { setErr(tr("Network error.")); return null; } finally { setBusy(false); await refresh(); await load(); }
  }, [run, refresh, load]);
  return { data, err, busy, contain };
}
