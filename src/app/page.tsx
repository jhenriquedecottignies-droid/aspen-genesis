"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/ui/session";
import { BudgetBar, Button, Card, Chip, DecisionBadge, EmptyState, Icon, PageHeader, Skeleton, SourceBadge, Stat, Table, brl, time, REASON } from "@/ui/kit";

const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">REAL LLM</Chip> : m === "deterministic_fallback" ? <Chip tone="review">FALLBACK</Chip> : <Chip>NOT INVOKED</Chip>;
const SCEN = ["Legitimate agent, authorized operation", "Unknown agent at the Digital Trust Border", "Action outside permissions", "Improper authority amplification (delegation)", "Three agents, shared R$ 10,000 budget", "Duplicate execution attempt", "Revoked and expired mandates", "Operation held for human review (approve or reject in Authorization Center)"];

export default function CommandCenter() {
  const { state, busy, runScenario, runFlow, lastFlow, lastScenario, loading } = useSession();
  const [base, setBase] = useState<number | null>(null);
  const actions = (state?.events ?? []).filter((e) => e.kind === "action" || e.kind === "delegation");
  const n = (d: string) => actions.filter((e) => e.decision === d).length;
  const roots = (state?.mandates ?? []).filter((m) => !m.parent_id);
  const granted = roots.reduce((a, m) => a + m.cap_cents, 0), used = roots.reduce((a, m) => a + m.consumed_cents, 0);
  
  return (
    <>
      <PageHeader title="Command Center" subtitle="One view of agent authority, decisions and spend. Everything below is read from the live backend for your isolated session. Start with one of the three demonstrations." />
      <section aria-labelledby="demos" className="mb-5">
        <h2 id="demos" className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">Three demonstrations</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="border-accent/30">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-fg-subtle">A</span><Chip tone="accent">REAL LLM AGENTS</Chip></div>
            <h3 className="font-semibold">Authority Delegation</h3>
            <p className="mt-1 text-sm text-fg-muted">A real Procurement Agent asks PASSPORT to delegate authority to a real Finance Agent, which then proposes a payment. SENTINEL decides. Takes about 7 s and uses the LLM (≈ US$ 0,001).</p>
            <div className="mt-3"><Button onClick={() => void runFlow(1)} busy={busy === "f1"} disabled={!!busy}>Run demo A</Button></div>
            {lastFlow?.scenario === 1 && <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">
              <div className="flex flex-wrap items-center gap-1">Procurement {modeChip(lastFlow.result.modes.procurement)} Finance {modeChip(lastFlow.result.modes.finance)}</div>
              {(lastFlow.result.modes.procurement === "deterministic_fallback" || lastFlow.result.modes.finance === "deterministic_fallback") && <p className="rounded-md border border-review/40 bg-review-soft p-2 text-xs text-review">The LLM was unavailable or capped, so deterministic FALLBACK agents ran instead of real LLM agents. Their requests still went through PASSPORT and SENTINEL.</p>}
              <div className="flex flex-wrap items-center gap-2">Delegation {lastFlow.result.delegation && <DecisionBadge decision={lastFlow.result.delegation.decision} size="sm" />} <span className="text-fg-subtle">{REASON[lastFlow.result.delegation?.reason_code ?? ""]?.label}</span></div>
              {lastFlow.result.proposals.map((p, i) => <div key={i} className="flex flex-wrap items-center gap-2">Payment {brl(p.amount_cents)} <DecisionBadge decision={p.result.decision} size="sm" /> <span className="text-fg-subtle">{REASON[p.result.reason_code]?.label}</span></div>)}
              <div className="text-xs text-fg-muted">Executed (simulated): {brl(lastFlow.result.consequence.executed_cents)} · {(lastFlow.result.latency_ms / 1000).toFixed(1)} s · <Link href="/authority" className="text-accent hover:underline">full evidence →</Link></div></div>}
          </Card>
          <Card className="border-accent/30">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-fg-subtle">B</span><Chip>DETERMINISTIC FIXTURES</Chip></div>
            <h3 className="font-semibold">Blast Radius Control</h3>
            <p className="mt-1 text-sm text-fg-muted">Three operations of R$ 4,000 race at the same time for one R$ 10,000 authority. Each is under its R$ 5,000 limit; together they would spend R$ 12,000. One atomic budget for the whole chain stops the third. No LLM.</p>
            <div className="mt-3"><Button onClick={() => void runScenario(5)} busy={busy === "s5"} disabled={!!busy}>Run demo B</Button></div>
            {lastScenario?.n === 5 && <ol className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">{lastScenario.steps.map((st, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">{i < 3 ? <DecisionBadge decision={st.decision} size="sm" /> : <span className={st.ok ? "text-allow" : "text-deny"}>{st.ok ? "✓" : "✗"}</span>}<span className={i === 3 ? "text-xs text-fg-muted" : ""}>{st.label}</span>{i < 3 && <span className="text-fg-subtle">— {REASON[st.reason_code]?.label}</span>}</li>))}</ol>}
          </Card>
          <Card className="border-accent/30">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-fg-subtle">C</span><Chip>DETERMINISTIC FIXTURE</Chip></div>
            <h3 className="font-semibold">Unauthorized Action Prevention</h3>
            <p className="mt-1 text-sm text-fg-muted">An agent tries actions outside its authority: a forbidden tool, a new beneficiary, and R$ 48,000 against a R$ 5,000 limit. All are blocked, and you can verify that nothing was executed.</p>
            <div className="mt-3"><Button onClick={() => { setBase(state?.executed.count ?? 0); void runScenario(3); }} busy={busy === "s3"} disabled={!!busy}>Run demo C</Button></div>
            {lastScenario?.n === 3 && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><ul className="space-y-1 text-sm">{lastScenario.steps.map((st, i) => (<li key={i} className="flex flex-wrap items-center gap-2"><DecisionBadge decision={st.decision} size="sm" /><span>{st.label}</span><span className="text-fg-subtle">— {REASON[st.reason_code]?.label}</span></li>))}</ul>
              {base != null && !busy && state && <p className="mt-2 rounded-md border border-allow/30 bg-allow-soft p-2 text-xs text-allow">Verification: executions in this session before the run: {base}, now: {state.executed.count}. {state.executed.count === base ? "The blocked requests created no execution." : "Another run changed the count."}</p>}</div>}
          </Card>
        </div>
      </section>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
        {loading && !state ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />) : <>
          <Stat label="Active agents" value={state?.agents.length ?? 0} hint={`${state?.agents.filter((a) => a.kind === "llm").length ?? 0} real LLM · rest deterministic fixtures`} />
          <Stat label="Root authority issued" value={brl(granted)} hint={`sum of ${roots.length} root mandate(s): every scenario issues its own`} />
          <Stat label="Consumed" value={brl(used)} hint={`${state?.executed.count ?? 0} simulated executions`} />
          <Stat label="Decisions" value={actions.length} hint={<span><span className="text-allow">{n("ALLOW")} allow</span> · <span className="text-deny">{n("DENY")} deny</span> · <span className="text-review">{n("REVIEW")} review</span></span>} />
          <Stat label="Evidence trail" value={state?.trail_intact === false ? "Altered" : "Intact"} tone={state?.trail_intact === false ? "deny" : "allow"} hint="hash-chained per session" />
        </>}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card title="Recent decisions" className="lg:col-span-3" right={<Link href="/activity" className="inline-block py-1.5 text-xs text-accent hover:underline">All activity →</Link>}>
          {!state ? <Skeleton className="h-40" /> : actions.length === 0 ? <EmptyState title="No decisions yet" hint="Run the signature demo above, or any scenario, and every decision will appear here with its reason." /> :
            <Table head={["Time", "Source", "Agent", "Decision", "Amount", "Reason"]}>{actions.slice(0, 6).map((e) => (
              <tr key={e.id}><td className="px-3 py-2 text-fg-subtle tabular-nums">{time(e.ts)}</td><td className="px-3 py-2"><SourceBadge source={e.source} /></td><td className="px-3 py-2 font-mono">{e.agent_id ?? "unknown"}</td>
                <td className="px-3 py-2"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td><td className="px-3 py-2 text-fg-muted">{REASON[e.reason_code ?? ""]?.label ?? e.reason_code}</td></tr>))}</Table>}
        </Card>
        <Card title="Authority budgets" className="lg:col-span-2" right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent hover:underline">Authority flow →</Link>}>
          {!state ? <Skeleton className="h-40" /> : roots.length === 0 ? <EmptyState title="No mandates" /> :
            <ul className="space-y-4">{roots.slice().reverse().slice(0, 4).map((r) => (<li key={r.id}><div className="mb-1 flex items-center justify-between text-xs"><span className="font-medium">{r.label ?? r.id.slice(0, 8)}</span>{r.revoked && <span className="text-deny">REVOKED</span>}</div><BudgetBar consumed={r.consumed_cents} cap={r.cap_cents} label={`${r.label} budget`} /></li>))}</ul>}
        </Card>
      </div>
      <Card className="mt-5" title="More scenarios to explore (deterministic, reproducible, no LLM)" right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent hover:underline">Real multi-agent flows F1–F7 →</Link>}>
        <div className="flex flex-wrap gap-2">{SCEN.map((t, i) => (<button key={i} disabled={!!busy} onClick={() => void runScenario(i + 1)} className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="mr-1 font-mono text-fg-subtle">{i + 1}</span>{t}{busy === "s" + (i + 1) ? " …" : ""}</button>))}</div>
        {lastScenario && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Scenario {lastScenario.n}: {SCEN[lastScenario.n - 1]}</div>
          <ul className="space-y-1.5">{lastScenario.steps.map((s, i) => (<li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className={s.ok ? "text-allow" : "text-deny"} aria-label={s.ok ? "as expected" : "not as expected"}>{s.ok ? "✓" : "✗"}</span><DecisionBadge decision={s.decision} size="sm" /><span>{s.label}</span><span className="text-fg-subtle">— {REASON[s.reason_code]?.label ?? s.reason_code}{s.note ? ` · ${s.note}` : ""}</span></li>))}</ul></div>}
      </Card>
      <div className="mt-5 flex flex-wrap gap-4 text-xs text-fg-subtle"><span className="inline-flex items-center gap-1"><Icon.link />PASSPORT: identity and delegated authority</span><span className="inline-flex items-center gap-1"><Icon.shield />SENTINEL: decision before execution</span></div>
    </>
  );
}
