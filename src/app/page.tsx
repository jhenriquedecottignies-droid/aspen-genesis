"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/ui/session";
import { AuthorityBar, BudgetBar, Button, Card, Chip, DecisionBadge, EmptyState, Eyebrow, Figure, Figures, PageHeader, Skeleton, SourceBadge, Table, brl, time, REASON } from "@/ui/kit";
import { PRODUCTS } from "@/ui/brand";
import { TrustBorder } from "@/ui/border";
import { useImmune } from "@/ui/immune";

const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">REAL LLM</Chip> : m === "deterministic_fallback" ? <Chip tone="review">FALLBACK</Chip> : <Chip>NOT INVOKED</Chip>;
const SCEN = ["Legitimate agent, authorized operation", "Unknown agent at the Digital Trust Border", "Action outside permissions", "Improper authority amplification (delegation)", "Three agents, shared R$ 10,000 budget", "Duplicate execution attempt", "Revoked and expired mandates", "Operation held for human review (approve or reject in Authorization Center)"];

export default function CommandCenter() {
  const { state, busy, runScenario, runFlow, lastFlow, lastScenario, loading } = useSession();
  const { data: immune } = useImmune();
  const [base, setBase] = useState<number | null>(null);
  const actions = (state?.events ?? []).filter((e) => e.kind === "action" || e.kind === "delegation");
  const n = (d: string) => actions.filter((e) => e.decision === d).length;
  const roots = (state?.mandates ?? []).filter((m) => !m.parent_id);
  const granted = roots.reduce((a, m) => a + m.cap_cents, 0), used = roots.reduce((a, m) => a + m.consumed_cents, 0);
  
  return (
    <>
      <PageHeader eyebrow="ASPEN · Build autonomy. Preserve control." title="Command Center" subtitle="Agents act, ASPEN decides. See how much authority was granted, used and preserved, and what every agent did. All figures are read live from your isolated session." />
      <section aria-labelledby="border" className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="rule-accent" /><h2 id="border" className="eyebrow text-fg">Digital Trust Border · the latest decision, end to end</h2></div>
          <Link href="/convergence" className="inline-block rounded-md bg-fg px-3.5 py-2 text-sm font-semibold text-canvas hover:bg-white">Integrated demonstration →</Link></div>
        <TrustBorder />
      </section>
      <section aria-labelledby="demos" className="mb-5">
        <div className="mb-3 flex items-center gap-3"><span className="rule-accent" /><h2 id="demos" className="eyebrow text-fg">Start here · three demonstrations</h2></div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">A</span><Chip tone="accent">REAL LLM AGENTS</Chip></div>
            <h3 className="font-semibold">Authority Delegation</h3>
            <p className="mt-1 text-sm text-fg-muted">A real Procurement Agent asks PASSPORT to delegate authority to a real Finance Agent, which then proposes a payment. SENTINEL decides. Takes about 7 s and uses the LLM (≈ US$ 0,001).</p>
            <div className="mt-3"><Button onClick={() => void runFlow(1)} busy={busy === "f1"} disabled={!!busy}>Run demo A</Button></div>
            {lastFlow?.scenario === 1 && <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">
              <div className="flex flex-wrap items-center gap-1">Procurement {modeChip(lastFlow.result.modes.procurement)} Finance {modeChip(lastFlow.result.modes.finance)}</div>
              {(lastFlow.result.modes.procurement === "deterministic_fallback" || lastFlow.result.modes.finance === "deterministic_fallback") && <p className="rounded-md border border-review/40 bg-review-soft p-2 text-xs text-review">The LLM was unavailable or capped, so deterministic FALLBACK agents ran instead of real LLM agents. Their requests still went through PASSPORT and SENTINEL.</p>}
              <div className="flex flex-wrap items-center gap-2">Delegation {lastFlow.result.delegation && <DecisionBadge decision={lastFlow.result.delegation.decision} size="sm" />} <span className="text-fg-subtle">{REASON[lastFlow.result.delegation?.reason_code ?? ""]?.label}</span></div>
              {lastFlow.result.proposals.map((p, i) => <div key={i} className="flex flex-wrap items-center gap-2">Payment {brl(p.amount_cents)} <DecisionBadge decision={p.result.decision} size="sm" /> <span className="text-fg-subtle">{REASON[p.result.reason_code]?.label}</span></div>)}
              <div className="text-xs text-fg-muted">Executed (simulated): {brl(lastFlow.result.consequence.executed_cents)} · {(lastFlow.result.latency_ms / 1000).toFixed(1)} s · <Link href="/authority" className="text-accent-fg hover:underline">full evidence →</Link></div></div>}
          </Card>
          <Card className="transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">B</span><Chip>DETERMINISTIC FIXTURES</Chip></div>
            <h3 className="font-semibold">Blast Radius Control</h3>
            <p className="mt-1 text-sm text-fg-muted">Three operations of R$ 4,000 race at the same time for one R$ 10,000 authority. Each is under its R$ 5,000 limit; together they would spend R$ 12,000. One atomic budget for the whole chain stops the third. No LLM.</p>
            <div className="mt-3"><Button onClick={() => void runScenario(5)} busy={busy === "s5"} disabled={!!busy}>Run demo B</Button></div>
            {lastScenario?.n === 5 && <ol className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">{lastScenario.steps.map((st, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">{i < 3 ? <DecisionBadge decision={st.decision} size="sm" /> : <span className={st.ok ? "text-allow" : "text-deny"}>{st.ok ? "✓" : "✗"}</span>}<span className={i === 3 ? "text-xs text-fg-muted" : ""}>{st.label}</span>{i < 3 && <span className="text-fg-subtle">— {REASON[st.reason_code]?.label}</span>}</li>))}</ol>}
          </Card>
          <Card className="transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">C</span><Chip>DETERMINISTIC FIXTURE</Chip></div>
            <h3 className="font-semibold">Unauthorized Action Prevention</h3>
            <p className="mt-1 text-sm text-fg-muted">An agent tries actions outside its authority: a forbidden tool, a new beneficiary, and R$ 48,000 against a R$ 5,000 limit. All are blocked, and you can verify that nothing was executed.</p>
            <div className="mt-3"><Button onClick={() => { setBase(state?.executed.count ?? 0); void runScenario(3); }} busy={busy === "s3"} disabled={!!busy}>Run demo C</Button></div>
            {lastScenario?.n === 3 && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><ul className="space-y-1 text-sm">{lastScenario.steps.map((st, i) => (<li key={i} className="flex flex-wrap items-center gap-2"><DecisionBadge decision={st.decision} size="sm" /><span>{st.label}</span><span className="text-fg-subtle">— {REASON[st.reason_code]?.label}</span></li>))}</ul>
              {base != null && !busy && state && <p className="mt-2 rounded-md border border-allow/30 bg-allow-soft p-2 text-xs text-allow">Verification: executions in this session before the run: {base}, now: {state.executed.count}. {state.executed.count === base ? "The blocked requests created no execution." : "Another run changed the count."}</p>}</div>}
          </Card>
        </div>
      </section>

      <section aria-labelledby="authority" className="mb-5">
        <div className="mb-3 flex items-center gap-3"><span className="rule-accent" /><h2 id="authority" className="eyebrow text-fg">Authority &amp; exposure · granted, used, preserved</h2></div>
        {loading && !state ? <Skeleton className="h-44" /> : (
          <div className="grid items-start gap-5 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><Eyebrow tone="subtle">Root authority issued</Eyebrow><div className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{brl(granted)}</div></div>
                <div className="text-right text-xs text-fg-subtle">sum of {roots.length} root mandate{roots.length === 1 ? "" : "s"}<br />every scenario issues its own</div></div>
              <AuthorityBar granted={granted} used={used} />
              <div className="mt-5"><Figures cols={3}>
                <Figure label="Decisions" value={actions.length} hint={<span><span className="text-allow">{n("ALLOW")} allow</span> · <span className="text-deny">{n("DENY")} deny</span> · <span className="text-review">{n("REVIEW")} review</span></span>} />
                <Figure label="Executed (simulated)" value={state?.executed.count ?? 0} hint={brl(used) + " in total"} />
                <Figure label="Evidence trail" value={state?.trail_intact === false ? "Altered" : "Intact"} tone={state?.trail_intact === false ? "deny" : "allow"} hint="hash-chained per session" />
              </Figures></div>
              <div className="mt-3"><Figures cols={4}>
                <Figure label="Agents with authority" value={new Set((state?.mandates ?? []).filter((m) => !m.revoked).map((m) => m.agent_id)).size} hint="hold at least one active mandate" />
                <Figure label="Revoked mandates" value={(state?.mandates ?? []).filter((m) => m.revoked).length} tone={(state?.mandates ?? []).some((m) => m.revoked) ? "review" : undefined} hint="authority withdrawn" />
                <Figure label="Operations blocked" value={n("DENY")} tone={n("DENY") ? "deny" : undefined} hint="refused before execution" />
                <Figure label="Agents quarantined" value={immune?.counts.quarantines ?? 0} tone={immune?.counts.quarantines ? "allow" : undefined} hint="supervised containment" />
              </Figures></div>
            </Card>
            <Card title="Agent activity" className="lg:col-span-2" right={<span className="text-xs text-fg-subtle">{state?.agents.length ?? 0} agents · {state?.agents.filter((a) => a.kind === "llm").length ?? 0} real LLM</span>}>
              {(state?.agents.length ?? 0) === 0 ? <EmptyState title="No agents yet" hint="Run a demonstration to see agents act." /> :
                <ul className="divide-y divide-line">{state!.agents.map((a) => { const mine = actions.filter((e) => e.agent_id === a.id); const c = (d: string) => mine.filter((e) => e.decision === d).length;
                  return (<li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><div className="min-w-0"><div className="truncate text-sm font-medium">{a.display_name}</div><div className="mt-0.5">{a.kind === "llm" ? <Chip tone="accent">REAL LLM</Chip> : <Chip>FIXTURE</Chip>}</div></div>
                    {mine.length === 0 ? <span className="text-xs text-fg-subtle">no activity</span> : <div className="flex shrink-0 gap-2 text-xs tabular-nums"><span className="text-allow" title="allowed">✓ {c("ALLOW")}</span><span className="text-deny" title="denied">✕ {c("DENY")}</span><span className="text-review" title="held for review">‖ {c("REVIEW")}</span></div>}</li>); })}</ul>}
            </Card>
          </div>)}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-5">
        <Card title="Recent decisions" className="lg:col-span-3" right={<Link href="/activity" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">All activity →</Link>}>
          {!state ? <Skeleton className="h-40" /> : actions.length === 0 ? <EmptyState title="No decisions yet" hint="Run the signature demo above, or any scenario, and every decision will appear here with its reason." /> :
            <Table head={["Time", "Agent", "Decision", "Amount", "Reason"]}>{actions.slice(0, 6).map((e) => (
              <tr key={e.id}><td className="px-3 py-2 text-fg-subtle tabular-nums">{time(e.ts)}</td><td className="px-3 py-2"><div className="whitespace-nowrap font-mono">{e.agent_id ?? "unknown"}</div><div className="mt-0.5"><SourceBadge source={e.source} short /></div></td>
                <td className="px-3 py-2"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td><td className="px-3 py-2 text-fg-muted">{REASON[e.reason_code ?? ""]?.label ?? e.reason_code}</td></tr>))}</Table>}
        </Card>
        <Card title="Authority budgets" className="lg:col-span-2" right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">Authority flow →</Link>}>
          {!state ? <Skeleton className="h-40" /> : roots.length === 0 ? <EmptyState title="No mandates" /> :
            <ul className="space-y-4">{roots.slice().reverse().slice(0, 4).map((r) => (<li key={r.id}><div className="mb-1 flex items-center justify-between text-xs"><span className="font-medium">{r.label ?? r.id.slice(0, 8)}</span>{r.revoked && <span className="text-deny">REVOKED</span>}</div><BudgetBar consumed={r.consumed_cents} cap={r.cap_cents} label={`${r.label} budget`} /></li>))}</ul>}
        </Card>
      </div>
      <Card className="mt-5" title="More scenarios to explore (deterministic, reproducible, no LLM)" right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">Real multi-agent flows F1–F7 →</Link>}>
        <div className="flex flex-wrap gap-2">{SCEN.map((t, i) => (<button key={i} disabled={!!busy} onClick={() => void runScenario(i + 1)} className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="mr-1 font-mono text-fg-subtle">{i + 1}</span>{t}{busy === "s" + (i + 1) ? " …" : ""}</button>))}</div>
        {lastScenario && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Scenario {lastScenario.n}: {SCEN[lastScenario.n - 1]}</div>
          <ul className="space-y-1.5">{lastScenario.steps.map((s, i) => (<li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className={s.ok ? "text-allow" : "text-deny"} aria-label={s.ok ? "as expected" : "not as expected"}>{s.ok ? "✓" : "✗"}</span><DecisionBadge decision={s.decision} size="sm" /><span>{s.label}</span><span className="text-fg-subtle">— {REASON[s.reason_code]?.label ?? s.reason_code}{s.note ? ` · ${s.note}` : ""}</span></li>))}</ul></div>}
      </Card>
      <section aria-labelledby="platform" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center gap-3"><span className="rule-accent" /><h2 id="platform" className="eyebrow text-fg">One infrastructure · five products</h2><span className="text-xs text-fg-subtle">first functional versions (v0.1); live figures read from this session</span></div>
        <ul className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">{PRODUCTS.map((p) => {
          const ms = state?.mandates ?? []; const live: Record<string, string> = {
            sandbox: "8 crash tests · test sessions are separate", passport: `${ms.length} mandates · ${ms.filter((m) => m.revoked).length} revoked`,
            sentinel: `${n("ALLOW")} allow · ${n("DENY")} deny · ${n("REVIEW")} review`, immune: immune ? `${immune.counts.violations} violations · ${immune.counts.alerts} alerts · ${immune.counts.quarantines} quarantined` : "…",
            blackbox: state ? `${state.events.length} events · chain ${state.trail_intact ? "intact" : "ALTERED"}` : "…" };
          return (<li key={p.id} className="bg-surface-1"><Link href={p.href} className="block p-4 transition hover:bg-surface-2 focus-visible:bg-surface-2"><div className="eyebrow text-fg-subtle">{p.phase}</div><div className="mt-1 text-sm font-semibold tracking-wide">{p.displayName}</div><div className="mt-0.5 text-xs text-fg-muted">{p.role}</div>
            <div className="mt-3 text-xs tabular-nums text-fg-muted">{live[p.id]}</div></Link></li>); })}</ul>
        <p className="mt-2 text-[11px] text-fg-subtle">Authority &amp; Exposure here only reads existing data (mandates, decisions, quarantines). It is not a Digital Risk Twin, which remains on the roadmap.</p>
      </section>
    </>
  );
}
