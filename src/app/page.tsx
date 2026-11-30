"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/ui/session";
import { AuthorityBar, BudgetBar, Button, Card, Chip, DecisionBadge, EmptyState, Eyebrow, Figure, Figures, PageHeader, Skeleton, SourceBadge, Table, brl, time, REASON } from "@/ui/kit";
import { PRODUCTS } from "@/ui/brand";
import { useRef } from "react";
import { useT, tr } from "@/i18n";
import { TrustBorder } from "@/ui/border";
import { useImmune } from "@/ui/immune";

const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">{tr("REAL LLM")}</Chip> : m === "deterministic_fallback" ? <Chip tone="review">{tr("FALLBACK")}</Chip> : <Chip>{tr("NOT INVOKED")}</Chip>;
const rl = (l?: string) => (l ? tr(l) : l);
const CONC = /^(agent-[a-c]) requests R\$ 4,000 \(concurrent\)$/;
const stepLabel = (l: string) => { const m = CONC.exec(l); return m ? tr("{agent} requests R$ 4,000 (concurrent)", { agent: m[1] }) : tr(l); };
const SCEN = ["Legitimate agent, authorized operation", "Unknown agent at the Digital Trust Border", "Action outside permissions", "Improper authority amplification (delegation)", "Three agents, shared R$ 10,000 budget", "Duplicate execution attempt", "Revoked and expired mandates", "Operation held for human review (approve or reject in Authorization Center)"];

export default function CommandCenter() {
  const { t } = useT();
  const { state, busy, runScenario, runFlow, lastFlow, lastScenario, loading } = useSession();
  const { data: immune } = useImmune();
  const [base, setBase] = useState<number | null>(null);
  const [tabSel, setTabSel] = useState<string | null>(null); const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const actions = (state?.events ?? []).filter((e) => e.kind === "action" || e.kind === "delegation");
  const n = (d: string) => actions.filter((e) => e.decision === d).length;
  const roots = (state?.mandates ?? []).filter((m) => !m.parent_id);
  const granted = roots.reduce((a, m) => a + m.cap_cents, 0), used = roots.reduce((a, m) => a + m.consumed_cents, 0);
  
  const ms = state?.mandates ?? [];
  const live: Record<string, string> = {
    sandbox: t("8 crash tests · separate test sessions"), passport: t("{n} mandates · {r} revoked", { n: ms.length, r: ms.filter((m) => m.revoked).length }),
    sentinel: t("{a} allow · {d} deny · {r} review", { a: n("ALLOW"), d: n("DENY"), r: n("REVIEW") }), immune: immune ? t("{v} violations · {al} alerts · {q} quarantined", { v: immune.counts.violations, al: immune.counts.alerts, q: immune.counts.quarantines }) : "…",
    blackbox: state ? t("{n} events · chain {s}", { n: state.events.length, s: state.trail_intact ? t("intact") : t("ALTERED") }) : "…" };
  const TABS = [{ id: "demos", label: "Quick demonstrations" }, { id: "decisions", label: "Recent decisions" }, { id: "agents", label: "Agents" }, { id: "budgets", label: "Budgets" }, { id: "scenarios", label: "More scenarios" }];
  const tab = tabSel ?? (actions.length > 0 ? "decisions" : "demos");
  const onKey = (e: React.KeyboardEvent, i: number) => { const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!k) return; e.preventDefault(); const tb = TABS[(i + k + TABS.length) % TABS.length]; setTabSel(tb.id); tabRefs.current[tb.id]?.focus(); };
  return (
    <>
      <section aria-labelledby="hero" className="mb-6">
        <div className="eyebrow mb-2 text-accent-fg">{t("ASPEN · Build autonomy. Preserve control.")}</div>
        <div className="flex flex-wrap items-end justify-between gap-4"><div className="max-w-3xl"><h1 id="hero" className="text-2xl font-semibold tracking-tight md:text-[30px]">{t("Five products. One trust infrastructure for autonomous agents.")}</h1>
          <p className="mt-2 text-sm text-fg-muted">{t("Agents act; ASPEN limits their authority, decides every action, detects misuse, contains it under human supervision and keeps the evidence. All figures below are read live from your isolated session.")}</p></div>
          <div className="flex flex-wrap gap-2"><Link href="/convergence" className="inline-block rounded-md bg-fg px-4 py-2.5 text-sm font-semibold text-canvas hover:bg-white">{t("Run the integrated demonstration →")}</Link><button type="button" onClick={() => { setTabSel("demos"); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" }); }} className="rounded-md border border-line-strong bg-surface-2 px-4 py-2.5 text-sm hover:bg-surface-3">{t("Quick demos")}</button></div></div>
        <ol className="mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-5" aria-label={t("The five products, in the order of the agent lifecycle")}>{PRODUCTS.map((p, i) => (
          <li key={p.id} className="bg-surface-1"><Link href={p.href} className="relative block h-full p-4 transition hover:bg-surface-2 focus-visible:bg-surface-2"><div className="flex items-center justify-between"><span className="eyebrow text-fg-subtle">{i + 1} · {t(p.phase)}</span><span aria-hidden className="text-fg-subtle">→</span></div>
            <div className="mt-1 text-sm font-semibold tracking-wide">{p.displayName}</div><div className="mt-0.5 text-xs text-fg-muted">{t(p.role)}</div><div className="mt-3 text-xs tabular-nums text-fg-muted">{live[p.id]}</div></Link></li>))}</ol>
      </section>

      <section aria-labelledby="border" className="mb-6">
        <div className="mb-3 flex items-center gap-3"><span className="rule-accent" /><h2 id="border" className="eyebrow text-fg">{t("Digital Trust Border · the latest decision, end to end")}</h2></div>
        <TrustBorder />
      </section>

      <section aria-labelledby="authority" className="mb-6">
        <div className="mb-3 flex items-center gap-3"><span className="rule-accent" /><h2 id="authority" className="eyebrow text-fg">{t("Authority & exposure · granted, used, preserved")}</h2></div>
        {loading && !state ? <Skeleton className="h-44" /> : <Card>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><Eyebrow tone="subtle">{t("Root authority issued")}</Eyebrow><div className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{brl(granted)}</div></div>
                <div className="text-right text-xs text-fg-subtle">{roots.length === 1 ? t("sum of {n} root mandate", { n: roots.length }) : t("sum of {n} root mandates", { n: roots.length })}<br />{t("every scenario issues its own")}</div></div>
              <AuthorityBar granted={granted} used={used} />
              <div className="mt-5"><Figures cols={3}>
                <Figure label={t("Decisions")} value={actions.length} hint={<span><span className="text-allow">{t("{n} allow", { n: n("ALLOW") })}</span> · <span className="text-deny">{t("{n} deny", { n: n("DENY") })}</span> · <span className="text-review">{t("{n} review", { n: n("REVIEW") })}</span></span>} />
                <Figure label={t("Executed (simulated)")} value={state?.executed.count ?? 0} hint={t("{amount} in total", { amount: brl(used) })} />
                <Figure label={t("Evidence trail")} value={state?.trail_intact === false ? t("Altered") : t("Intact")} tone={state?.trail_intact === false ? "deny" : "allow"} hint={t("hash-chained per session")} />
              </Figures></div>
              <div className="mt-3"><Figures cols={4}>
                <Figure label={t("Agents with authority")} value={new Set((state?.mandates ?? []).filter((m) => !m.revoked).map((m) => m.agent_id)).size} hint={t("hold at least one active mandate")} />
                <Figure label={t("Revoked mandates")} value={(state?.mandates ?? []).filter((m) => m.revoked).length} tone={(state?.mandates ?? []).some((m) => m.revoked) ? "review" : undefined} hint={t("authority withdrawn")} />
                <Figure label={t("Operations blocked")} value={n("DENY")} tone={n("DENY") ? "deny" : undefined} hint={t("refused before execution")} />
                <Figure label={t("Agents quarantined")} value={immune?.counts.quarantines ?? 0} tone={immune?.counts.quarantines ? "allow" : undefined} hint={t("supervised containment")} />
              </Figures></div>
            </Card>}
        <p className="mt-2 text-[11px] text-fg-subtle">{t("Authority & Exposure only reads existing data (mandates, decisions, quarantines). It is not a Digital Risk Twin, which remains on the roadmap.")}</p>
      </section>

      <section id="explore" aria-labelledby="explore-h" className="mb-4 scroll-mt-4">
        <h2 id="explore-h" className="sr-only">{t("Explore")}</h2>
        <div role="tablist" aria-label={t("Explore this session")} className="mb-4 flex gap-1 overflow-x-auto border-b border-line">{TABS.map((tb, i) => (
          <button key={tb.id} ref={(el) => { tabRefs.current[tb.id] = el; }} role="tab" id={`tab-${tb.id}`} aria-selected={tab === tb.id} aria-controls={`panel-${tb.id}`} tabIndex={tab === tb.id ? 0 : -1} onClick={() => setTabSel(tb.id)} onKeyDown={(e) => onKey(e, i)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm transition ${tab === tb.id ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}>{t(tb.label)}</button>))}</div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
          {tab === "demos" && <div className="reveal"><div className="grid gap-4 lg:grid-cols-3">
          <Card className="demo-card h-full transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">A</span><Chip tone="accent">{t("REAL LLM AGENTS")}</Chip></div>
            <h3 className="font-semibold">{t("Authority Delegation")}</h3>
            <p className="mt-1 text-sm text-fg-muted">{t("A real Procurement Agent asks PASSPORT to delegate authority to a real Finance Agent, which then proposes a payment. SENTINEL decides. Takes about 7 s and uses the LLM (≈ US$ 0,001).")}</p>
            <div className="demo-cta mt-3"><Button onClick={() => void runFlow(1)} busy={busy === "f1"} disabled={!!busy}>{t("Run demo A")}</Button></div>
            {lastFlow?.scenario === 1 && <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">
              <div className="flex flex-wrap items-center gap-1">{t("Procurement")} {modeChip(lastFlow.result.modes.procurement)} {t("Finance")} {modeChip(lastFlow.result.modes.finance)}</div>
              {(lastFlow.result.modes.procurement === "deterministic_fallback" || lastFlow.result.modes.finance === "deterministic_fallback") && <p className="rounded-md border border-review/40 bg-review-soft p-2 text-xs text-review">{t("The LLM was unavailable or capped, so deterministic FALLBACK agents ran instead of real LLM agents. Their requests still went through PASSPORT and SENTINEL.")}</p>}
              <div className="flex flex-wrap items-center gap-2">{t("Delegation")} {lastFlow.result.delegation && <DecisionBadge decision={lastFlow.result.delegation.decision} size="sm" />} <span className="text-fg-subtle">{rl(REASON[lastFlow.result.delegation?.reason_code ?? ""]?.label)}</span></div>
              {lastFlow.result.proposals.map((p, i) => <div key={i} className="flex flex-wrap items-center gap-2">{t("Payment")} {brl(p.amount_cents)} <DecisionBadge decision={p.result.decision} size="sm" /> <span className="text-fg-subtle">{rl(REASON[p.result.reason_code]?.label)}</span></div>)}
              <div className="text-xs text-fg-muted">{t("Executed (simulated)")}: {brl(lastFlow.result.consequence.executed_cents)} · {(lastFlow.result.latency_ms / 1000).toFixed(1)} s · <Link href="/authority" className="text-accent-fg hover:underline">{t("full evidence →")}</Link></div></div>}
          </Card>
          <Card className="demo-card h-full transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">B</span><Chip>{t("DETERMINISTIC FIXTURES")}</Chip></div>
            <h3 className="font-semibold">{t("Blast Radius Control")}</h3>
            <p className="mt-1 text-sm text-fg-muted">{t("Three operations of R$ 4,000 race at the same time for one R$ 10,000 authority. Each is under its R$ 5,000 limit; together they would spend R$ 12,000. One atomic budget for the whole chain stops the third. No LLM.")}</p>
            <div className="demo-cta mt-3"><Button onClick={() => void runScenario(5)} busy={busy === "s5"} disabled={!!busy}>{t("Run demo B")}</Button></div>
            {lastScenario?.n === 5 && <ol className="mt-3 space-y-1 border-t border-line pt-3 text-sm" aria-live="polite">{lastScenario.steps.map((st, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">{i < 3 ? <DecisionBadge decision={st.decision} size="sm" /> : <span className={st.ok ? "text-allow" : "text-deny"}>{st.ok ? "✓" : "✗"}</span>}<span className={i === 3 ? "text-xs text-fg-muted" : ""}>{stepLabel(st.label)}</span>{i < 3 && <span className="text-fg-subtle">— {rl(REASON[st.reason_code]?.label)}</span>}</li>))}</ol>}
          </Card>
          <Card className="demo-card h-full transition hover:border-line-strong">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-md border border-line-strong font-mono text-xs font-semibold text-fg">C</span><Chip>{t("DETERMINISTIC FIXTURE")}</Chip></div>
            <h3 className="font-semibold">{t("Unauthorized Action Prevention")}</h3>
            <p className="mt-1 text-sm text-fg-muted">{t("An agent tries actions outside its authority: a forbidden tool, a new beneficiary, and R$ 48,000 against a R$ 5,000 limit. All are blocked, and you can verify that nothing was executed.")}</p>
            <div className="demo-cta mt-3"><Button onClick={() => { setBase(state?.executed.count ?? 0); void runScenario(3); }} busy={busy === "s3"} disabled={!!busy}>{t("Run demo C")}</Button></div>
            {lastScenario?.n === 3 && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><ul className="space-y-1 text-sm">{lastScenario.steps.map((st, i) => (<li key={i} className="flex flex-wrap items-center gap-2"><DecisionBadge decision={st.decision} size="sm" /><span>{stepLabel(st.label)}</span><span className="text-fg-subtle">— {rl(REASON[st.reason_code]?.label)}</span></li>))}</ul>
              {base != null && !busy && state && <p className="mt-2 rounded-md border border-allow/30 bg-allow-soft p-2 text-xs text-allow">{t("Verification: executions in this session before the run: {base}, now: {now}.", { base, now: state.executed.count })} {state.executed.count === base ? t("The blocked requests created no execution.") : t("Another run changed the count.")}</p>}</div>}
          </Card>
        </div></div>}
          {tab === "decisions" && <div className="reveal"><Card title={t("Recent decisions")}  right={<Link href="/activity" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">{t("All activity →")}</Link>}>
          {!state ? <Skeleton className="h-40" /> : actions.length === 0 ? <EmptyState title={t("No decisions yet")} hint={t("Run the signature demo above, or any scenario, and every decision will appear here with its reason.")} /> :
            <Table head={[t("Time"), t("Agent"), t("Decision"), t("Amount"), t("Reason")]}>{actions.slice(0, 6).map((e) => (
              <tr key={e.id}><td className="px-3 py-2 text-fg-subtle tabular-nums">{time(e.ts)}</td><td className="px-3 py-2"><div className="whitespace-nowrap font-mono">{e.agent_id ?? t("unknown")}</div><div className="mt-0.5"><SourceBadge source={e.source} short /></div></td>
                <td className="px-3 py-2"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td><td className="px-3 py-2 text-fg-muted">{REASON[e.reason_code ?? ""]?.label ? t(REASON[e.reason_code ?? ""].label) : e.reason_code}</td></tr>))}</Table>}
        </Card></div>}
          {tab === "agents" && <div className="reveal"><Card title={t("Agent activity")}  right={<span className="text-xs text-fg-subtle">{t("{n} agents · {m} real LLM", { n: state?.agents.length ?? 0, m: state?.agents.filter((a) => a.kind === "llm").length ?? 0 })}</span>}>
              {(state?.agents.length ?? 0) === 0 ? <EmptyState title={t("No agents yet")} hint={t("Run a demonstration to see agents act.")} /> :
                <ul className="divide-y divide-line">{state!.agents.map((a) => { const mine = actions.filter((e) => e.agent_id === a.id); const c = (d: string) => mine.filter((e) => e.decision === d).length;
                  return (<li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><div className="min-w-0"><div className="truncate text-sm font-medium">{a.display_name}</div><div className="mt-0.5">{a.kind === "llm" ? <Chip tone="accent">{t("REAL LLM")}</Chip> : <Chip>{t("FIXTURE")}</Chip>}</div></div>
                    {mine.length === 0 ? <span className="text-xs text-fg-subtle">{t("no activity")}</span> : <div className="flex shrink-0 gap-2 text-xs tabular-nums"><span className="text-allow" title={t("allowed")}>✓ {c("ALLOW")}</span><span className="text-deny" title={t("denied")}>✕ {c("DENY")}</span><span className="text-review" title={t("held for review")}>‖ {c("REVIEW")}</span></div>}</li>); })}</ul>}
            </Card></div>}
          {tab === "budgets" && <div className="reveal"><Card title={t("Authority budgets")}  right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">{t("Authority flow →")}</Link>}>
          {!state ? <Skeleton className="h-40" /> : roots.length === 0 ? <EmptyState title={t("No mandates")} /> :
            <ul className="space-y-4">{roots.slice().reverse().slice(0, 4).map((r) => (<li key={r.id}><div className="mb-1 flex items-center justify-between text-xs"><span className="font-medium">{r.label ?? r.id.slice(0, 8)}</span>{r.revoked && <span className="text-deny">{t("REVOKED")}</span>}</div><BudgetBar consumed={r.consumed_cents} cap={r.cap_cents} label={t("{label} budget", { label: r.label ?? "" })} /></li>))}</ul>}
        </Card></div>}
          {tab === "scenarios" && <div className="reveal"><Card title={t("More scenarios to explore (deterministic, reproducible, no LLM)")} right={<Link href="/authority" className="inline-block py-1.5 text-xs text-accent-fg hover:underline">{t("Real multi-agent flows F1–F7 →")}</Link>}>
        <div className="flex flex-wrap gap-2">{SCEN.map((sc, i) => (<button key={i} disabled={!!busy} onClick={() => void runScenario(i + 1)} className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="mr-1 font-mono text-fg-subtle">{i + 1}</span>{t(sc)}{busy === "s" + (i + 1) ? " …" : ""}</button>))}</div>
        {lastScenario && <div className="mt-3 border-t border-line pt-3" aria-live="polite"><div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">{t("Scenario {n}: {title}", { n: lastScenario.n, title: t(SCEN[lastScenario.n - 1]) })}</div>
          <ul className="space-y-1.5">{lastScenario.steps.map((s, i) => (<li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className={s.ok ? "text-allow" : "text-deny"} aria-label={s.ok ? t("as expected") : t("not as expected")}>{s.ok ? "✓" : "✗"}</span><DecisionBadge decision={s.decision} size="sm" /><span>{stepLabel(s.label)}</span><span className="text-fg-subtle">— {REASON[s.reason_code]?.label ? t(REASON[s.reason_code].label) : s.reason_code}{s.note ? ` · ${t(s.note)}` : ""}</span></li>))}</ul></div>}
      </Card></div>}
        </div>
      </section>
    </>
  );
}
