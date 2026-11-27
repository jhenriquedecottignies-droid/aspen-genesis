"use client";
import Link from "next/link";
import { useSession } from "@/ui/session";
import { BudgetBar, Button, Card, DecisionBadge, EmptyState, Icon, PageHeader, Skeleton, SourceBadge, Stat, Table, brl, time, REASON } from "@/ui/kit";

const SCEN = ["Legitimate agent, authorized operation", "Unknown agent at the Digital Trust Border", "Action outside permissions", "Improper authority amplification (delegation)", "Three agents, shared R$ 10,000 budget", "Duplicate execution attempt", "Revoked and expired mandates", "Operation held for human review (approve or reject in Authorization Center)"];

export default function CommandCenter() {
  const { state, busy, runScenario, lastScenario, loading } = useSession();
  const actions = (state?.events ?? []).filter((e) => e.kind === "action" || e.kind === "delegation");
  const n = (d: string) => actions.filter((e) => e.decision === d).length;
  const roots = (state?.mandates ?? []).filter((m) => !m.parent_id);
  const granted = roots.reduce((a, m) => a + m.cap_cents, 0), used = roots.reduce((a, m) => a + m.consumed_cents, 0);
  const sig = lastScenario?.n === 5 ? lastScenario.steps : null;

  return (
    <>
      <PageHeader title="Command Center" subtitle="One view of agent authority, decisions and spend. Everything below is read from the live backend for your isolated session." />
      <Card className="mb-5 border-accent/30">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl"><div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">Signature demo</div>
            <h2 className="text-lg font-semibold">Three agents, one shared budget</h2>
            <p className="mt-1 text-sm text-fg-muted">Each agent may pay up to R$ 5,000 per transaction, so each R$ 4,000 payment looks fine on its own. Together they would spend R$ 12,000 of a R$ 10,000 authority. SENTINEL tracks one atomic budget across the whole delegation chain and blocks the third.</p></div>
          <div className="flex flex-col gap-2 sm:items-end"><Button onClick={() => void runScenario(5)} busy={busy === "s5"}>Run the demo</Button>
            <Link href="/authority" className="text-xs text-accent hover:underline">Or run it with two real LLM agents →</Link></div>
        </div>
        {sig && <ol className="mt-4 space-y-1.5 border-t border-line pt-4" aria-live="polite">{sig.map((s, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 text-sm"><DecisionBadge decision={s.decision} /><span>{s.label}</span><span className="text-fg-subtle">— {REASON[s.reason_code]?.label ?? s.reason_code}</span></li>))}
          <li className="pt-1 text-xs text-fg-muted">Result: R$ 8,000 executed (simulated), R$ 2,000 of authority remains. The blocked request never reached the executor.</li></ol>}
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
        {loading && !state ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />) : <>
          <Stat label="Active agents" value={state?.agents.length ?? 0} hint={`${state?.agents.filter((a) => a.kind === "llm").length ?? 0} real LLM · rest deterministic fixtures`} />
          <Stat label="Authority granted" value={brl(granted)} hint={`${roots.length} root mandate(s)`} />
          <Stat label="Consumed" value={brl(used)} hint={`${state?.executed.count ?? 0} simulated executions`} />
          <Stat label="Decisions" value={actions.length} hint={<span><span className="text-allow">{n("ALLOW")} allow</span> · <span className="text-deny">{n("DENY")} deny</span> · <span className="text-review">{n("REVIEW")} review</span></span>} />
          <Stat label="Evidence trail" value={state?.trail_intact === false ? "Altered" : "Intact"} tone={state?.trail_intact === false ? "deny" : "allow"} hint="hash-chained per session" />
        </>}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card title="Recent decisions" className="lg:col-span-3" right={<Link href="/activity" className="text-xs text-accent hover:underline">All activity →</Link>}>
          {!state ? <Skeleton className="h-40" /> : actions.length === 0 ? <EmptyState title="No decisions yet" hint="Run the signature demo above, or any scenario, and every decision will appear here with its reason." /> :
            <Table head={["Time", "Source", "Agent", "Decision", "Amount", "Reason"]}>{actions.slice(0, 6).map((e) => (
              <tr key={e.id}><td className="px-3 py-2 text-fg-subtle tabular-nums">{time(e.ts)}</td><td className="px-3 py-2"><SourceBadge source={e.source} /></td><td className="px-3 py-2 font-mono">{e.agent_id ?? "unknown"}</td>
                <td className="px-3 py-2"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td><td className="px-3 py-2 text-fg-muted">{REASON[e.reason_code ?? ""]?.label ?? e.reason_code}</td></tr>))}</Table>}
        </Card>
        <Card title="Authority budgets" className="lg:col-span-2" right={<Link href="/authority" className="text-xs text-accent hover:underline">Authority flow →</Link>}>
          {!state ? <Skeleton className="h-40" /> : roots.length === 0 ? <EmptyState title="No mandates" /> :
            <ul className="space-y-4">{roots.slice().reverse().slice(0, 4).map((r) => (<li key={r.id}><div className="mb-1 flex items-center justify-between text-xs"><span className="font-medium">{r.label ?? r.id.slice(0, 8)}</span>{r.revoked && <span className="text-deny">REVOKED</span>}</div><BudgetBar consumed={r.consumed_cents} cap={r.cap_cents} label={`${r.label} budget`} /></li>))}</ul>}
        </Card>
      </div>
      <Card className="mt-5" title="Deterministic scenarios (reproducible, no LLM)">
        <div className="flex flex-wrap gap-2">{SCEN.map((t, i) => (<button key={i} disabled={!!busy} onClick={() => void runScenario(i + 1)} className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="mr-1 font-mono text-fg-subtle">{i + 1}</span>{t}{busy === "s" + (i + 1) ? " …" : ""}</button>))}</div>
        {lastScenario && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Scenario {lastScenario.n}: {SCEN[lastScenario.n - 1]}</div>
          <ul className="space-y-1.5">{lastScenario.steps.map((s, i) => (<li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className={s.ok ? "text-allow" : "text-deny"} aria-label={s.ok ? "as expected" : "not as expected"}>{s.ok ? "✓" : "✗"}</span><DecisionBadge decision={s.decision} size="sm" /><span>{s.label}</span><span className="text-fg-subtle">— {REASON[s.reason_code]?.label ?? s.reason_code}{s.note ? ` · ${s.note}` : ""}</span></li>))}</ul></div>}
      </Card>
      <div className="mt-5 flex flex-wrap gap-4 text-xs text-fg-subtle"><span className="inline-flex items-center gap-1"><Icon.link />PASSPORT: identity and delegated authority</span><span className="inline-flex items-center gap-1"><Icon.shield />SENTINEL: decision before execution</span></div>
    </>
  );
}
