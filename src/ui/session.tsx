"use client";
import { classify, networkProblem, type Problem } from "./errors";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type Mandate = { id: string; parent_id: string | null; agent_id: string; label: string | null; cap_cents: number; per_tx_cents: number; review_above_cents: number;
  consumed_cents: number; revoked: boolean; expires_at: string; tools: string[]; recipients: string[]; fingerprint: string; alg: string };
export type Ev = { id: number; ts: string; kind: string; agent_id: string | null; decision: string | null; reason_code: string | null; summary: string | null;
  source: string; amount_cents: number | null; mandate_id: string | null };
export type Pending = { id: string; agent_id: string; amount_cents: number; recipient_id: string; reference: string | null; tool: string | null; params_digest: string; mandate_id: string; created_at: string; review_expires_at: string | null; authority_available_cents: number };
export type ReviewHist = { action_id: string; outcome: string; reason_code: string; decided_at: string; agent_id: string; amount_cents: number; recipient_id: string };
export type ReviewResp = { outcome: string; reason_code: string; executed?: boolean; http?: number };
export type State = { run: string; created_at: string; agents: { id: string; display_name: string; kind: string }[]; mandates: Mandate[]; events: Ev[]; pending_reviews: Pending[]; review_history: ReviewHist[];
  executed: { total_cents: number; count: number }; llm: { calls: number; est_cost_usd: number }; trail_intact: boolean; llm_configured: boolean };
export type Step = { label: string; decision: string; reason_code: string; expected: string; ok: boolean; note?: string };
export type FlowResult = { mission: string; label: string; modes: { procurement: string; finance: string }; fault_injection?: string;
  chain: { human_authority: string; root_mandate: { id: string; holder: string; cap_cents: number }; delegated_mandate: { id: string; holder: string; cap_cents: number; parent: string } | null };
  delegation: { requested: { amount_brl: number | null; recipients: string[] }; decision: string; reason_code: string } | null;
  proposals: { agent: string; recipient_id: string; amount_cents: number; result: { decision: string; reason_code: string; status: string } }[];
  budget: { root_cap_cents: number; root_consumed_after_cents: number; root_available_cents: number };
  consequence: { executed_cents: number; executions: number; simulated: boolean };
  messages: { procurement: string | null; finance: string | null }; revoked_root?: boolean; llm: { calls: number; est_cost_usd: number };
  latency_ms: number; trace: { t_ms: number; kind: string; agent: string; summary: string; decision?: string; reason_code?: string }[] };
export type FlowResponse = { scenario?: number; title?: string; expectation?: string; as_expected?: boolean; result: FlowResult };

type Ctx = {
  run: string | null; state: State | null; error: Problem | null; loading: boolean; busy: string | null; notice: string | null; clearNotice: () => void;
  lastScenario: { n: number; steps: Step[] } | null; lastFlow: FlowResponse | null; lastAgent: unknown | null;
  newSession: () => Promise<void>; endSession: () => Promise<void>; refresh: (id?: string) => Promise<void>; clearError: () => void;
  decideReview: (id: string, digest: string, decision: "approve" | "reject") => Promise<ReviewResp | null>;
  runScenario: (n: number) => Promise<Step[] | null>; runFlow: (n: number) => Promise<FlowResponse | null>; runMission: (mission: string) => Promise<FlowResponse | null>;
};
const SessionCtx = createContext<Ctx | null>(null);
export const useSession = () => { const c = useContext(SessionCtx); if (!c) throw new Error("SessionProvider missing"); return c; };

const JSON_HEADERS = { "content-type": "application/json" };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [run, setRun] = useState<string | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<Problem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastScenario, setLastScenario] = useState<Ctx["lastScenario"]>(null);
  const [lastFlow, setLastFlow] = useState<FlowResponse | null>(null);
  const started = useRef(false);

  const newSession = useCallback(async () => {
    setLoading(true); setState(null);
    const r = await fetch("/api/v1/sessions", { method: "POST" });
    if (!r.ok) { setError(classify(r.status, await r.json().catch(() => null))); setLoading(false); return; }
    const { session_id } = await r.json(); localStorage.setItem("aspen_run", session_id);
    setRun(session_id); setLastScenario(null); setLastFlow(null); setError(null);
  }, []);
  useEffect(() => { if (started.current) return; started.current = true; const s = localStorage.getItem("aspen_run"); if (s) setRun(s); else void newSession(); }, [newSession]);

  const refresh = useCallback(async (id?: string) => {
    const target = id ?? run; if (!target) return;
    const r = await fetch(`/api/v1/sessions/${target}`);
    if (id && id !== run) { if (r.ok) setState(await r.json()); return; }                 // explicit target (for example a session just created): show it without waiting for the next render
    if (r.status === 404) { localStorage.removeItem("aspen_run"); setNotice("Your previous session expired or was deleted (sessions are meant to last about 24 h; records are removed by a cleanup job, typically within about 48 h, with no guaranteed time). A new isolated session was started; earlier results are no longer available."); await newSession(); return; }
    if (r.ok) { setState(await r.json()); setLoading(false); }
  }, [run, newSession]);
  useEffect(() => {
    void refresh();
    const t = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 3000); // no polling in background tabs
    return () => clearInterval(t);
  }, [refresh]);

  const call = useCallback(async <T,>(key: string, path: string, body?: unknown): Promise<T | null> => {
    if (!run) return null; setBusy(key); setError(null);
    try {
      const r = await fetch(`/api/v1/sessions/${run}/${path}`, { method: "POST", headers: body ? JSON_HEADERS : undefined, body: body ? JSON.stringify(body) : undefined });
      if (!r.ok) { setError(classify(r.status, await r.json().catch(() => null))); return null; }
      return (await r.json()) as T;
    } catch { setError(networkProblem()); return null; } finally { setBusy(null); void refresh(); }
  }, [run, refresh]);

  const decideReview = useCallback(async (id: string, digest: string, decision: "approve" | "reject") => {
    if (!run) return null; setBusy("r" + id); setError(null);
    try {
      const r = await fetch(`/api/v1/sessions/${run}/reviews/${id}`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ decision, params_digest: digest }) });
      const j = await r.json().catch(() => null);
      if (!r.ok && !j?.reason_code) { setError(classify(r.status, j)); return null; }
      return j as ReviewResp;
    } catch { setError(networkProblem()); return null; } finally { setBusy(null); void refresh(); }
  }, [run, refresh]);
  const endSession = useCallback(async () => {
    if (run) { await fetch(`/api/v1/sessions/${run}`, { method: "DELETE" }).catch(() => {}); }
    localStorage.removeItem("aspen_run"); await newSession();
  }, [run, newSession]);
  const runScenario = useCallback(async (n: number) => { const j = await call<{ steps: Step[] }>("s" + n, `scenarios/${n}`); if (j) setLastScenario({ n, steps: j.steps }); return j?.steps ?? null; }, [call]);
  const runFlow = useCallback(async (n: number) => { const j = await call<FlowResponse>("f" + n, `flows/${n}`); if (j) setLastFlow(j); return j; }, [call]);
  const runMission = useCallback(async (mission: string) => { const j = await call<FlowResponse>("mission", "mission", { mission }); if (j) setLastFlow(j); return j; }, [call]);

  return <SessionCtx.Provider value={{ run, state, error, loading, busy, notice, clearNotice: () => setNotice(null), lastScenario, lastFlow, lastAgent: null, newSession, endSession, refresh, clearError: () => setError(null), decideReview, runScenario, runFlow, runMission }}>{children}</SessionCtx.Provider>;
}
