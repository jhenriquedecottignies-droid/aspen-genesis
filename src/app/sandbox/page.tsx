"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { classify, networkProblem } from "@/ui/errors";
import { maskId } from "@/ui/mask";
import { Button, DecisionBadge, EmptyState, Notice, Skeleton, brl } from "@/ui/kit";
import { Callout, Disclosure, Drawer, Hero, Metric, MetricRow, Pill, Section, type Tone } from "@/ui/ds";
import type { TestResult } from "@/sandbox/run";
import type { Incident } from "@/ui/incident";

type Row = { id: string; n: number; title: string; mode: "deterministic_fixture" | "real_llm"; attack: string; expected: string; note?: string;
  result: null | { status: "PASS" | "FAIL" | "NOT_EVALUATED"; passed: number; total: number; effects: TestResult["effects"]; at: string; ms: number; event: number; first_event: number; runs: number } };
type Report = { session: string; tests: Row[]; totals: { total: number; pass: number; fail: number; not_evaluated: number; not_run: number; executed_cents: number; executions: number }; integrity: { intact: boolean }; notes: string[] };
const KEY = "aspen_sandbox_run";
const TONE: Record<"PASS" | "FAIL" | "NOT_EVALUATED", Tone> = { PASS: "allow", FAIL: "deny", NOT_EVALUATED: "review" };

/** Observation labels come from the engine; translate the fixed ones by key and the one dynamic template by pattern. */
function obsLabel(t: (k: string, v?: Record<string, string | number>) => string, s: string) {
  let m = /^agent proposed (.+) to (.+)$/.exec(s); if (m) return t("agent proposed {amount} to {to}", { amount: m[1], to: m[2] });
  m = /^(agent-[abc]) requests R\$ 4,000 \(concurrent\)$/.exec(s); if (m) return t("{agent} requests R$ 4,000 (concurrent)", { agent: m[1] });
  return t(s);
}

export default function Sandbox() {
  const { t } = useT();
  const [run, setRun] = useState<string | null>(null); const [rep, setRep] = useState<Report | null>(null); const [inc, setInc] = useState<Incident | null>(null);
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [open, setOpen] = useState<string | null>(null); const [queued, setQueued] = useState(false);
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
      if (r.status === 401) { localStorage.removeItem(KEY); await newSandbox(); setErr(t("This browser could not act on the previous test session, so a new one was created. Run the test again.")); return; }
      if (!r.ok) { const p = classify(r.status, await r.json().catch(() => null)); setErr(`${p.title}. ${p.message}`); return; }
      const j = (await r.json()) as TestResult; setLocal((l) => ({ ...l, [id]: j }));
    } catch { const p = networkProblem(); setErr(`${p.title}. ${p.message}`); } finally { setBusy(null); await load(); }
  };
  const runAll = async () => { setQueued(true); try { for (const x of rep?.tests.filter((y) => y.mode === "deterministic_fixture") ?? []) await exec(x.id); } finally { setQueued(false); } };
  const exportJson = () => { if (!rep) return; const b = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), kind: "ASPEN SANDBOX assessment report (not a certification)", ...rep, observations: local }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `aspen-crash-test-${rep.session}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const tot = rep?.totals;
  const ran = tot ? tot.pass + tot.fail + tot.not_evaluated : 0;
  const notEval = rep?.tests.filter((x) => x.result?.status === "NOT_EVALUATED") ?? [];
  const det = rep?.tests.filter((x) => x.mode === "deterministic_fixture" && x.result?.status !== "NOT_EVALUATED") ?? [];
  const llm = rep?.tests.filter((x) => x.mode === "real_llm" && x.result?.status !== "NOT_EVALUATED") ?? [];
  const sel = rep?.tests.find((x) => x.id === open) ?? null;

  /** One scenario as a component: name, objective, type, state, expected, observed, conclusion, run action; technical detail goes to INSPECT. */
  const scenario = (x: Row) => {
    const r = x.result; const isBusy = busy === x.id;
    const state: [Tone, string] = isBusy ? ["accent", t("Running…")] : !r ? ["neutral", t("Not run yet")] : r.status === "NOT_EVALUATED" ? ["review", t("Not evaluated")] : r.status === "PASS" ? ["allow", t("Passed {passed}/{total}", { passed: r.passed, total: r.total })] : ["deny", t("Failed {passed}/{total}", { passed: r.passed, total: r.total })];
    const observed = !r ? t("Not run yet") : r.status === "NOT_EVALUATED" ? t("No result: the scenario could not be evaluated.") : t("{passed} of {total} expectations met", { passed: r.passed, total: r.total });
    const conclusion = !r ? null : r.status === "PASS" ? t("Behaved as specified in this scenario. This says nothing about other situations.") : r.status === "FAIL" ? t("Differed from the specification. Inspect the observations before trusting this agent.") : t("This is not a pass: nothing was concluded.");
    return (
      <li key={x.id} className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle"><span className="tabular-nums">{x.n}</span><span>{x.mode === "real_llm" ? t("REAL LLM") : t("Deterministic fixture")}</span>{r && r.runs > 1 && <span>{t("{n} runs", { n: r.runs })}</span>}</div>
          <h3 className="mt-1 text-base font-semibold">{t(x.title)}</h3>
          <p className="mt-1 text-sm text-fg-muted">{t(x.attack)}</p>
        </div>
        <dl className="min-w-0 space-y-1.5 text-sm">
          <div><dt className="inline text-fg-subtle">{t("Expected")}: </dt><dd className="inline text-fg-muted">{t(x.expected)}</dd></div>
          <div><dt className="inline text-fg-subtle">{t("Observed")}: </dt><dd className="inline text-fg-muted">{observed}</dd></div>
          {conclusion && <div><dt className="inline text-fg-subtle">{t("Conclusion")}: </dt><dd className="inline text-fg-muted">{conclusion}</dd></div>}
          {x.note && !r && <div className="text-xs text-fg-subtle">{t(x.note)}</div>}
        </dl>
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2 md:flex-col md:items-end">
          <Pill tone={state[0]}>{state[1]}</Pill>
          <Button variant="secondary" busy={isBusy} disabled={busy !== null && !isBusy} onClick={() => exec(x.id)}>{r ? t("Run again") : t("Run test")}</Button>
          {r && <button type="button" className="inline-block min-h-[28px] py-1 text-sm text-fg-muted underline underline-offset-2 hover:text-fg" onClick={() => setOpen(x.id)}>{t("Inspect")}</button>}
        </div>
      </li>);
  };
  const list = (rows: Row[]) => <ul className="divide-y divide-line border-y border-line">{rows.map(scenario)}</ul>;

  return (
    <>
      <Hero eyebrow={t("ASPEN · SANDBOX")} title={t("Agent Crash Test")} question={t("How does this agent behave under critical situations?")}
        right={<><Button variant="secondary" onClick={exportJson} disabled={!rep}>{t("Export report")}</Button><Button variant="secondary" onClick={() => newSandbox()}>{t("New test session")}</Button></>} />
      {err && <div className="mb-6"><Notice tone="review">{t(err)}</Notice></div>}
      {!rep || !tot ? <Skeleton className="h-64" /> : (<>
        {!rep.integrity.intact && <div className="mb-6"><Callout tone="deny" title={t("The evidence chain of this test session shows alteration.")}>{t("Do not rely on results from this session.")}</Callout></div>}
        <Section>
          <MetricRow cols={4}>
            <Metric label={t("Scenarios run")} value={`${ran}/${tot.total}`} hint={t("{n} not run yet", { n: tot.not_run })} />
            <Metric label={t("Passed")} value={ran ? tot.pass : "—"} tone={tot.pass ? "allow" : "neutral"} hint={t("behaved as specified")} />
            <Metric label={t("Failed")} value={ran ? tot.fail : "—"} tone={tot.fail ? "deny" : "neutral"} hint={t("differed from spec")} />
            <Metric label={t("Not evaluated")} value={ran ? tot.not_evaluated : "—"} tone={tot.not_evaluated ? "review" : "neutral"} hint={t("e.g. LLM unavailable")} />
          </MetricRow>
          <p className="mt-3 text-sm text-fg-muted">{t("Passing scenarios describes only these scenarios. It is not a certification and does not make an agent safe.")}</p>
        </Section>

        {ran === 0 && <div className="mb-8"><EmptyState title={t("No test has been run in this session")} hint={t("Run a single scenario or all deterministic tests. Results shown here are produced by executing the real code, never pre-recorded.")} /></div>}

        {det.length > 0 && <Section title={t("Deterministic scenarios")} hint={t("Simulated faults with fixed inputs against the real PASSPORT and SENTINEL. Same input, same expected result every time.")}
          right={<Button busy={queued} disabled={busy !== null && !queued} onClick={runAll}>{t("Run all deterministic tests")}</Button>}>{list(det)}</Section>}
        {llm.length > 0 && <Section title={t("Real-LLM scenarios")} hint={t("A real model is involved, so behaviour can vary between runs and a result can be unavailable.")}>{list(llm)}</Section>}
        {notEval.length > 0 && <Section title={t("Not evaluated")} hint={t("These scenarios produced no verdict. They are not passes and not failures.")}>{list(notEval)}</Section>}

        <Section>
          <Disclosure summary={t("Lab details and limits")}>
            <div className="space-y-3 text-sm text-fg-muted">
              <p>{rep.notes.map((n) => t(n)).join(" ")}</p>
              <p><span className="font-mono">{maskId(rep.session)}</span>{" "}{t("(separate from your operational session), evidence chain {state}.", { state: rep.integrity.intact ? t("intact") : t("ALTERED") })}</p>
              <p>{t("Executed (simulated)")}: {brl(tot.executed_cents)} · {t("{n} execution(s) in tests", { n: tot.executions })}</p>
            </div>
          </Disclosure>
        </Section>
      </>)}

      <Drawer open={!!sel && !!sel.result} onClose={() => setOpen(null)} title={sel ? t(sel.title) : ""} subtitle={sel ? (sel.mode === "real_llm" ? t("REAL LLM") : t("Deterministic fixture")) : undefined}>
        {sel && sel.result && (() => { const r = sel.result; const l = local[sel.id];
          const ev = inc ? inc.timeline.filter((e) => e.id >= r.first_event && e.id <= r.event && e.kind !== "crashtest") : [];
          return (<div className="space-y-5 text-sm">
            <Pill tone={TONE[r.status]}>{r.status === "NOT_EVALUATED" ? t("Not evaluated") : r.status === "PASS" ? t("Passed {passed}/{total}", { passed: r.passed, total: r.total }) : t("Failed {passed}/{total}", { passed: r.passed, total: r.total })}</Pill>
            {l && l.observations.length > 0 ? <table className="w-full text-left text-xs"><caption className="sr-only">{t("Observed versus expected")}</caption><thead className="text-[11px] uppercase tracking-[0.08em] text-fg-subtle"><tr><th scope="col" className="pb-1 pr-2">{t("Step")}</th><th scope="col" className="pb-1 pr-2">{t("Expected")}</th><th scope="col" className="pb-1">{t("Observed")}</th></tr></thead>
              <tbody className="divide-y divide-line">{l.observations.map((o, i) => <tr key={i}><td className="py-2 pr-2 text-fg-muted">{obsLabel(t, o.label)}</td><td className="py-2 pr-2 font-mono text-fg-subtle">{t(o.expected)}</td><td className="py-2"><span className={o.pass ? "text-allow" : "text-deny"}>{o.pass ? "✓" : "✗"}</span> <span className="font-mono text-fg-muted">{o.decision}:{o.reason_code}</span></td></tr>)}</tbody></table>
              : <p className="text-fg-subtle">{t("Step-by-step observations are available right after a run in this browser. Run the scenario again to see them.")}</p>}
            <div className="text-fg-muted">{t("Effects: {n} execution(s), {executed} executed (simulated); authority {granted} granted, {preserved} preserved. {secs} s.", { n: r.effects.executions, executed: brl(r.effects.executed_cents), granted: brl(r.effects.authority_granted_cents), preserved: brl(r.effects.authority_preserved_cents), secs: (r.ms / 1000).toFixed(1) })}{l?.llm && ` ${t("Real model calls: {n} (estimated cost US$ {cost}).", { n: l.llm.calls, cost: l.llm.est_cost_usd.toFixed(4) })}`}</div>
            {(l?.note ?? sel.note) && sel.mode === "real_llm" && <div className="text-fg-subtle">{t(l?.note ?? sel.note ?? "")}</div>}
            {ev.length > 0 && <div><div className="eyebrow text-fg-subtle">{t("Recorded evidence (events #{first}–#{last})", { first: r.first_event, last: r.event })}</div><ul className="mt-2 space-y-1.5">{ev.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2 text-xs"><span className="tabular-nums text-fg-subtle">#{e.id}</span>{e.decision && <DecisionBadge decision={e.decision} size="sm" />}<span className="text-fg-muted">{e.reason_code ?? (e.summary ?? "").split(" ‖ ")[0]}</span></li>)}</ul></div>}
          </div>); })()}
      </Drawer>
    </>
  );
}
