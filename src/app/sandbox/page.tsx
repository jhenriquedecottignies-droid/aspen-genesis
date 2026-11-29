"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { classify, networkProblem } from "@/ui/errors";
import { maskId } from "@/ui/mask";
import { Button, Card, Chip, DecisionBadge, EmptyState, Figure, Figures, Notice, PageHeader, Skeleton, brl } from "@/ui/kit";
import type { TestResult } from "@/sandbox/run";
import type { Incident } from "@/ui/incident";

type Row = { id: string; n: number; title: string; mode: "deterministic_fixture" | "real_llm"; attack: string; expected: string; note?: string;
  result: null | { status: "PASS" | "FAIL" | "NOT_EVALUATED"; passed: number; total: number; effects: TestResult["effects"]; at: string; ms: number; event: number; first_event: number; runs: number } };
type Report = { session: string; tests: Row[]; totals: { total: number; pass: number; fail: number; not_evaluated: number; not_run: number; executed_cents: number; executions: number }; integrity: { intact: boolean }; notes: string[] };
const KEY = "aspen_sandbox_run";
const TONE = { PASS: "allow", FAIL: "deny", NOT_EVALUATED: "review" } as const;

export default function Sandbox() {
  const [run, setRun] = useState<string | null>(null); const [rep, setRep] = useState<Report | null>(null); const [inc, setInc] = useState<Incident | null>(null);
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [open, setOpen] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, TestResult>>({}); const started = useRef(false);

  const newSandbox = useCallback(async () => {
    setErr(null); const r = await fetch("/api/v1/sandbox/sessions", { method: "POST" });
    if (!r.ok) { const p = classify(r.status, await r.json().catch(() => null)); setErr(`${p.title}. ${p.message}`); return; }
    const { session_id } = await r.json(); localStorage.setItem(KEY, session_id); setRun(session_id); setRep(null); setInc(null); setLocal({});
  }, []);
  useEffect(() => { if (started.current) return; started.current = true; const s = localStorage.getItem(KEY); if (s) setRun(s); else void newSandbox(); }, [newSandbox]);
  const load = useCallback(async () => {
    if (!run) return;
    const r = await fetch(`/api/v1/sessions/${run}/crashtest`);
    if (r.status === 404 || r.status === 403) { localStorage.removeItem(KEY); await newSandbox(); return; }
    if (r.ok) setRep(await r.json());
    const i = await fetch(`/api/v1/sessions/${run}/incident`); if (i.ok) setInc(await i.json());
  }, [run, newSandbox]);
  useEffect(() => { void load(); }, [load]);

  const exec = async (id: string) => {
    if (!run) return; setBusy(id); setErr(null);
    try { const r = await fetch(`/api/v1/sessions/${run}/crashtest/${id}`, { method: "POST" });
      if (r.status === 401) { localStorage.removeItem(KEY); await newSandbox(); setErr("This browser could not act on the previous test session, so a new one was created. Run the test again."); return; }
      if (!r.ok) { const p = classify(r.status, await r.json().catch(() => null)); setErr(`${p.title}. ${p.message}`); return; }
      const j = (await r.json()) as TestResult; setLocal((l) => ({ ...l, [id]: j })); setOpen(id);
    } catch { const p = networkProblem(); setErr(`${p.title}. ${p.message}`); } finally { setBusy(null); await load(); }
  };
  const runAll = async () => { for (const t of rep?.tests.filter((x) => x.mode === "deterministic_fixture") ?? []) await exec(t.id); };
  const exportJson = () => { if (!rep) return; const b = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), kind: "ASPEN SANDBOX assessment report (not a certification)", ...rep, observations: local }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `aspen-crash-test-${rep.session}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const t = rep?.totals;
  return (
    <>
      <PageHeader eyebrow="ASPEN · SANDBOX" title="Agent Crash Test" subtitle="Run adversarial scenarios against the real PASSPORT and SENTINEL before an agent is trusted with authority. Tests run in a separate, isolated test session; nothing here touches your operational session."
        right={<div className="flex gap-2"><Button variant="secondary" onClick={exportJson} disabled={!rep}>Export report</Button><Button variant="secondary" onClick={() => newSandbox()}>New test session</Button></div>} />
      {err && <div className="mb-4"><Notice tone="review">{err}</Notice></div>}
      {!rep || !t ? <Skeleton className="h-64" /> : (<>
        <Figures cols={5}>
          <Figure label="Scenarios" value={t.total} hint={`${t.not_run} not run yet`} />
          <Figure label="Passed" value={t.pass} tone={t.pass ? "allow" : undefined} hint="behaved as specified" />
          <Figure label="Failed" value={t.fail} tone={t.fail ? "deny" : undefined} hint="differed from spec" />
          <Figure label="Not evaluated" value={t.not_evaluated} tone={t.not_evaluated ? "review" : undefined} hint="e.g. LLM unavailable" />
          <Figure label="Executed (simulated)" value={brl(t.executed_cents)} hint={`${t.executions} execution(s) in tests`} />
        </Figures>
        <div className="mt-4"><Notice>{rep.notes.join(" ")} <span className="font-mono">{maskId(rep.session)}</span> (separate from your operational session), evidence chain {rep.integrity.intact ? "intact" : "ALTERED"}.</Notice></div>
        <div className="mt-4 flex items-center justify-between"><h2 className="eyebrow text-fg-muted">Scenarios</h2><Button busy={busy !== null} onClick={runAll}>Run all deterministic tests</Button></div>
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">{rep.tests.map((x) => { const r = x.result; const l = local[x.id]; const isOpen = open === x.id;
          const ev = inc && r ? inc.timeline.filter((e) => e.id >= r.first_event && e.id <= r.event && e.kind !== "crashtest") : [];
          return (
            <li key={x.id} className="rounded-lg border border-line bg-surface-1 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs"><span className="tabular-nums text-fg-subtle">{x.n}</span><Chip tone={x.mode === "real_llm" ? "accent" : "neutral"}>{x.mode === "real_llm" ? "REAL LLM" : "Deterministic fixture"}</Chip>
                {r && <Chip tone={TONE[r.status]}>{r.status === "NOT_EVALUATED" ? "Not evaluated" : r.status === "PASS" ? `Passed ${r.passed}/${r.total}` : `Failed ${r.passed}/${r.total}`}</Chip>}{r && r.runs > 1 && <span className="text-fg-subtle">{r.runs} runs</span>}</div>
              <h3 className="mt-2 font-medium">{x.title}</h3>
              <p className="mt-1 text-xs text-fg-muted"><span className="text-fg-subtle">Attack: </span>{x.attack}</p>
              <p className="mt-1 text-xs text-fg-muted"><span className="text-fg-subtle">Expected: </span>{x.expected}</p>
              {x.note && <p className="mt-1 text-[11px] text-fg-subtle">{x.note}</p>}
              <div className="mt-3 flex items-center gap-2"><Button variant="secondary" busy={busy === x.id} disabled={busy !== null && busy !== x.id} onClick={() => exec(x.id)}>{r ? "Run again" : "Run test"}</Button>
                {r && <button type="button" className="inline-block py-1.5 text-xs text-fg-muted underline underline-offset-2 hover:text-fg" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.id)}>{isOpen ? "Hide" : "Show"} observed vs expected</button>}</div>
              {isOpen && r && (<div className="mt-3 space-y-3 border-t border-line pt-3 text-xs">
                {l && l.observations.length > 0 && <table className="w-full text-left"><caption className="sr-only">Observed versus expected</caption><thead className="text-[11px] uppercase tracking-[0.08em] text-fg-subtle"><tr><th scope="col" className="pb-1 pr-2">Step</th><th scope="col" className="pb-1 pr-2">Expected</th><th scope="col" className="pb-1">Observed</th></tr></thead>
                  <tbody className="divide-y divide-line">{l.observations.map((o, i) => <tr key={i}><td className="py-1.5 pr-2 text-fg-muted">{o.label}</td><td className="py-1.5 pr-2 font-mono text-fg-subtle">{o.expected}</td><td className="py-1.5"><span className={o.pass ? "text-allow" : "text-deny"}>{o.pass ? "✓" : "✗"}</span> <span className="font-mono text-fg-muted">{o.decision}:{o.reason_code}</span></td></tr>)}</tbody></table>}
                <div className="text-fg-muted">Effects: {r.effects.executions} execution(s), {brl(r.effects.executed_cents)} executed (simulated); authority {brl(r.effects.authority_granted_cents)} granted, {brl(r.effects.authority_preserved_cents)} preserved. {(r.ms / 1000).toFixed(1)} s.{l?.llm && ` Real model calls: ${l.llm.calls} (estimated cost US$ ${l.llm.est_cost_usd.toFixed(4)}).`}</div>
                {(l?.note ?? x.note) && x.mode === "real_llm" && <div className="text-fg-subtle">{l?.note ?? x.note}</div>}
                {ev.length > 0 && <div><div className="eyebrow text-fg-subtle">Recorded evidence (events #{r.first_event}–#{r.event})</div><ul className="mt-1 space-y-1">{ev.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2"><span className="tabular-nums text-fg-subtle">#{e.id}</span>{e.decision && <DecisionBadge decision={e.decision} size="sm" />}<span className="text-fg-muted">{e.reason_code ?? (e.summary ?? "").split(" ‖ ")[0]}</span></li>)}</ul></div>}
              </div>)}
            </li>); })}</ul>
        {t.pass + t.fail + t.not_evaluated === 0 && <div className="mt-4"><EmptyState title="No test has been run in this session" hint="Run a single scenario or all deterministic tests. Results shown here are produced by executing the real code, never pre-recorded." /></div>}
      </>)}
    </>
  );
}
