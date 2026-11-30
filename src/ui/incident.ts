"use client";
import { useEffect, useState } from "react";
import { tr } from "@/i18n";
import { useSession } from "./session";
import type { Result } from "../blackbox/reconstruct";

export type Incident = Result & { session: string; integrity: { intact: boolean; first_broken_event: number | null; method: string } };
export type IncidentFilters = { agent?: string; decision?: string; kind?: string; operation?: string; upto?: number };

/** Fetches the BLACKBOX reconstruction of the current session; re-fetches whenever the recorded event count changes (no timers of its own). */
export function useIncident(f: IncidentFilters = {}) {
  const { run, state } = useSession();
  const [data, setData] = useState<Incident | null>(null); const [err, setErr] = useState<string | null>(null);
  const n = state?.events.length ?? 0; const key = JSON.stringify(f);
  useEffect(() => {
    if (!run) return; let dead = false;
    const q = new URLSearchParams(); for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "") q.set(k, String(v));
    fetch(`/api/v1/sessions/${run}/incident?${q}`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => { if (!dead) { setData(j); setErr(null); } }).catch(() => { if (!dead) setErr(tr("Could not load the reconstruction.")); });
    return () => { dead = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, n, key]);
  return { data, err };
}
