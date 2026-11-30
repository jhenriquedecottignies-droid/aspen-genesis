"use client";
/**
 * Command Center (Order 016-D). The operational synthesis of ASPEN, read live from the isolated session. Presentation only.
 * L1 UNDERSTAND: purpose, operational state, alerts that need a human, the latest decision end to end, authority granted/used/preserved.
 * L2 EXPLORE: tabs (recent decisions, agents, budgets, demonstrations, more scenarios). L3 INSPECT lives in BLACKBOX / Activity (linked).
 * Empty session: one line, ONE primary action (the integrated demonstration) and the three quick demos. No zero-cards, no invented figures.
 */
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useSession, type Ev, type Mandate, type State } from "@/ui/session";
import { BudgetBar, Button, Chip, DecisionBadge, Skeleton, SourceBadge, Table, brl, time, REASON } from "@/ui/kit";
import { Disclosure, Hero, Metric, Panel, Pill, Section, type Tone } from "@/ui/ds";
import { PRODUCTS } from "@/ui/brand";
import { useT, tr } from "@/i18n";
import { useImmune } from "@/ui/immune";

const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">{tr("REAL LLM")}</Chip> : m === "deterministic_fallback" ? <Chip tone="review">{tr("FALLBACK")}</Chip> : <Chip>{tr("NOT INVOKED")}</Chip>;
const rl = (l?: string) => (l ? tr(l) : l);
const CONC = /^(agent-[a-c]) requests R\$ 4,000 \(concurrent\)$/;
const stepLabel = (l: string) => { const m = CONC.exec(l); return m ? tr("{agent} requests R$ 4,000 (concurrent)", { agent: m[1] }) : tr(l); };
const reasonText = (code: string | null | undefined) => (code && REASON[code]?.label ? tr(REASON[code].label) : code ?? "—");
const SCEN = ["Legitimate agent, authorized operation", "Unknown agent at the Digital Trust Border", "Action outside permissions", "Improper authority amplification (delegation)", "Three agents, shared R$ 10,000 budget", "Duplicate execution attempt", "Revoked and expired mandates", "Operation held for human review (approve or reject in Authorization Center)"];
const PRIMARY = "inline-flex items-center rounded-md bg-fg px-4 py-2.5 text-sm font-semibold text-canvas transition hover:bg-white";
const SECONDARY = "inline-flex items-center rounded-md border border-line-strong px-4 py-2.5 text-sm text-fg transition hover:bg-surface-2";
const LINK = "inline-block py-1.5 text-sm text-accent-fg hover:underline";
const ACCENT_L: Record<Tone, string> = { allow: "border-l-allow", deny: "border-l-deny", review: "border-l-review", accent: "border-l-accent", neutral: "border-l-line-strong" };
const TEXT: Record<Tone, string> = { allow: "text-allow", deny: "text-deny", review: "text-review", accent: "text-accent-fg", neutral: "text-fg" };

function lineage(id: string | null, ms: Mandate[]) { const out: Mandate[] = []; let cur = ms.find((m) => m.id === id); const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) { seen.add(cur.id); out.unshift(cur); cur = ms.find((m) => m.id === cur!.parent_id); } return out; }

/* ---------- the five products, as a light lifecycle strip ---------- */
function Lifecycle() {
  const { t } = useT();
  return (
    <ol aria-label={t("The five products, in the order of the agent lifecycle")} className="mb-10 grid grid-cols-2 gap-x-4 gap-y-1 border-y border-line py-3 sm:grid-cols-3 lg:grid-cols-5">
      {PRODUCTS.map((p, i) => (
        <li key={p.id} className="min-w-0"><Link href={p.href} className="group flex min-h-[44px] flex-col justify-center rounded-md px-2 py-1.5 transition hover:bg-surface-1">
          <span className="text-[11px] text-fg-subtle">{i + 1} · {t(p.phase)}</span>
          <span className="flex items-baseline gap-1.5"><span className="text-sm font-semibold tracking-wide">{p.name}</span><span aria-hidden className="text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-fg motion-reduce:transition-none">→</span></span>
          <span className="truncate text-xs text-fg-muted" title={t(p.role)}>{t(p.role)}</span>
        </Link></li>))}
    </ol>);
}

/* ---------- live state hero: the latest decision, end to end (Digital Trust Border, simplified) ---------- */
function LatestDecision({ state, e }: { state: State; e: Ev }) {
  const { t } = useT();
  const chain = lineage(e.mandate_id, state.mandates);
  const rule = e.reason_code ? REASON[e.reason_code] : null;
  const d = e.decision;
  const tone: Tone = d === "ALLOW" ? "allow" : d === "REVIEW" ? "review" : d === "DENY" ? "deny" : "neutral";
  const headline = d === "ALLOW" ? t("Allowed and executed (simulated).") : d === "REVIEW" ? t("Held for human review. Nothing has been executed.") : d === "DENY" ? t("Blocked before execution. Nothing was executed.") : t("Decision recorded: {decision}.", { decision: d ?? "—" });
  const conseq = d === "ALLOW" ? [t("Executed (simulated)"), t("authority consumed along the chain")] : d === "REVIEW" ? [t("Held for human review"), t("authority preserved")] : [t("Not executed"), t("authority preserved")];
  const steps: { k: string; v: ReactNode; s?: ReactNode }[] = [
    { k: t("Authority"), v: chain.length ? <span className="font-mono text-[13px]">{chain.map((m) => m.agent_id).join(" → ")}</span> : t("no mandate presented"), s: chain[0] ? t("root {amount}", { amount: brl(chain[0].cap_cents) }) : undefined },
    { k: t("Agent"), v: <span className="font-mono text-[13px]">{e.agent_id ?? t("unknown")}</span>, s: <SourceBadge source={e.source} short /> },
    { k: t("Operation"), v: <span className="tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</span>, s: t("payment request") },
    { k: t("Policy"), v: rule ? t(rule.label) : e.reason_code ?? "—", s: rule ? t(rule.rule) : undefined },
    { k: t("Decision"), v: <DecisionBadge decision={d} />, s: t("by SENTINEL") },
    { k: t("Consequence"), v: <span className={`font-medium ${TEXT[tone === "neutral" ? "deny" : tone]}`}>{conseq[0]}</span>, s: conseq[1] },
  ];
  return (
    <section aria-labelledby="latest-h" className="mb-10">
      <div key={e.id} className={`reveal rounded-xl border border-line border-l-[3px] bg-surface-1 p-5 md:p-6 ${ACCENT_L[tone]}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="latest-h" className="eyebrow text-fg-muted">{t("Latest decision · Digital Trust Border")}</h2>
          <span className="text-xs tabular-nums text-fg-subtle">{time(e.ts)}</span>
        </div>
        <p className={`mt-3 text-2xl font-semibold leading-tight tracking-tight md:text-[28px] ${TEXT[tone]}`}>{headline}</p>
        <ol aria-label={t("Latest decision, from authority to consequence")} className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 md:grid-cols-3 lg:grid-cols-6">
          {steps.map((s, i) => (
            <li key={i} className="min-w-0"><div className="text-[11px] font-medium uppercase tracking-[0.1em] text-fg-subtle">{i + 1} · {s.k}</div>
              <div className="mt-1.5 break-words text-sm">{s.v}</div>{s.s && <div className="mt-1 text-xs text-fg-muted">{s.s}</div>}</li>))}
        </ol>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-fg-subtle">
          <span>{t("Recorded as event #{id}.", { id: e.id })}</span>
          <Link href="/blackbox" className="inline-block py-1.5 text-accent-fg hover:underline">{t("Inspect it in BLACKBOX →")}</Link>
          {d === "REVIEW" && <Link href="/authorization" className="inline-block py-1.5 text-accent-fg hover:underline">{t("Decide in the Authorization Center →")}</Link>}
        </div>
      </div>
    </section>);
}

/* ---------- alerts that need a human (only rendered when there is something) ---------- */
function Attention({ pending, alerts }: { pending: number; alerts: { title: string; agent_id: string }[] }) {
  const { t } = useT();
  if (!pending && !alerts.length) return null;
  return (
    <section aria-labelledby="att-h" className="mb-6">
      <h2 id="att-h" className="sr-only">{t("Needs your attention")}</h2>
      <Panel tone="review" className="p-0!">
        <ul className="divide-y divide-review/20">
          {pending > 0 && <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"><span className="text-sm font-medium text-review">{pending === 1 ? t("1 operation is waiting for your decision.") : t("{n} operations are waiting for your decision.", { n: pending })}</span><Link href="/authorization" className={LINK}>{t("Open the Authorization Center →")}</Link></li>}
          {alerts.length > 0 && <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"><span className="text-sm font-medium text-review">{alerts.length === 1 ? t("Open IMMUNE alert: {title} ({agent}).", { title: t(alerts[0].title), agent: alerts[0].agent_id }) : t("{n} open IMMUNE alerts, latest: {title} ({agent}).", { n: alerts.length, title: t(alerts[0].title), agent: alerts[0].agent_id })}</span><Link href="/immune" className={LINK}>{t("Review in IMMUNE →")}</Link></li>}
        </ul>
      </Panel>
    </section>);
}

/* ---------- Authority & exposure: one block, big numbers ---------- */
function Exposure({ state, quarantined }: { state: State; quarantined: number | null }) {
  const { t } = useT();
  const actions = state.events.filter((e) => e.kind === "action" || e.kind === "delegation");
  const n = (d: string) => actions.filter((e) => e.decision === d).length;
  const roots = state.mandates.filter((m) => !m.parent_id);
  const granted = roots.reduce((a, m) => a + m.cap_cents, 0), used = roots.reduce((a, m) => a + m.consumed_cents, 0), preserved = Math.max(granted - used, 0);
  const pct = granted ? Math.min(100, (used / granted) * 100) : 0;
  const withAuth = new Set(state.mandates.filter((m) => !m.revoked).map((m) => m.agent_id)).size;
  const revoked = state.mandates.filter((m) => m.revoked).length;
  const facts: { label: string; value: number; tone?: Tone }[] = [
    { label: t("Agents with authority"), value: withAuth },
    { label: t("Operations allowed"), value: n("ALLOW"), tone: n("ALLOW") ? "allow" : undefined },
    { label: t("Operations blocked"), value: n("DENY"), tone: n("DENY") ? "deny" : undefined },
    { label: t("Held for review"), value: n("REVIEW"), tone: n("REVIEW") ? "review" : undefined },
    ...(revoked ? [{ label: t("Revoked mandates"), value: revoked, tone: "review" as Tone }] : []),
    ...(quarantined ? [{ label: t("Agents quarantined"), value: quarantined }] : []),
  ];
  return (
    <Section title={t("Authority & exposure")} right={<Link href="/twin" className={LINK}>{t("Explore exposure in the Digital Risk Twin →")}</Link>}>
      <Panel className="md:p-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Metric size="lg" label={t("Authority granted")} value={brl(granted)} hint={roots.length === 1 ? t("sum of {n} root mandate", { n: roots.length }) : t("sum of {n} root mandates", { n: roots.length })} />
          <Metric label={t("Authority used")} value={brl(used)} tone={used ? "allow" : "neutral"} hint={t("executed (simulated)")} />
          <Metric label={t("Authority preserved")} value={brl(preserved)} hint={t("still available, not exposed")} />
        </div>
        <div className="mt-5 flex h-2 w-full overflow-hidden rounded-full bg-surface-3" role="img" aria-label={t("Authority granted {granted}, used {used}, preserved {preserved}", { granted: brl(granted), used: brl(used), preserved: brl(preserved) })}>
          <div className="h-full bg-allow" style={{ width: `${pct}%` }} /><div className="h-full bg-fg-muted/50" style={{ width: `${100 - pct}%` }} />
        </div>
        <dl className={`mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4 ${facts.length > 4 ? "lg:grid-cols-6" : ""}`}>
          {facts.map((f) => (<div key={f.label} className="min-w-0"><dt className="text-xs text-fg-subtle">{f.label}</dt><dd className={`mt-1 text-xl font-semibold tabular-nums ${f.tone ? TEXT[f.tone] : ""}`}>{f.value}</dd></div>))}
        </dl>
      </Panel>
      <p className="mt-3 text-xs leading-relaxed text-fg-subtle">{t("This block only reads existing session data (mandates, decisions, quarantines). Deeper what-if exposure analysis lives in the Digital Risk Twin V0.1.")}</p>
    </Section>);
}

/* ---------- the three quick demonstrations (A real LLM, B and C deterministic) ---------- */
function Demos({ base, setBase, onRun }: { base: number | null; setBase: (n: number) => void; onRun: () => void }) {
  const { t } = useT();
  const { state, busy, runScenario, runFlow, lastFlow, lastScenario } = useSession();
  const head = (letter: string, tag: ReactNode, title: string) => (<><div className="flex flex-wrap items-center justify-between gap-2"><span className="eyebrow text-fg-subtle">{t("Demo {x}", { x: letter })}</span>{tag}</div><h3 className="mt-2 text-base font-semibold">{title}</h3></>);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel className="flex flex-col">
        {head("A", <Pill tone="accent">{t("REAL LLM AGENTS")}</Pill>, t("Authority Delegation"))}
        <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{t("A real Procurement Agent asks PASSPORT to delegate authority to a real Finance Agent, which then proposes a payment. SENTINEL decides. Takes about 7 s and uses the LLM (≈ US$ 0,001).")}</p>
        <div className="mt-auto pt-4"><Button onClick={() => { onRun(); void runFlow(1); }} busy={busy === "f1"} disabled={!!busy}>{t("Run demo A")}</Button></div>
        {lastFlow?.scenario === 1 && <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm" aria-live="polite">
          <div className="flex flex-wrap items-center gap-1.5">{t("Procurement")} {modeChip(lastFlow.result.modes.procurement)} {t("Finance")} {modeChip(lastFlow.result.modes.finance)}</div>
          {(lastFlow.result.modes.procurement === "deterministic_fallback" || lastFlow.result.modes.finance === "deterministic_fallback") && <p className="text-xs leading-relaxed text-review">{t("The LLM was unavailable or capped, so deterministic FALLBACK agents ran instead of real LLM agents. Their requests still went through PASSPORT and SENTINEL.")}</p>}
          <div className="flex flex-wrap items-center gap-2">{t("Delegation")} {lastFlow.result.delegation && <DecisionBadge decision={lastFlow.result.delegation.decision} size="sm" />} <span className="text-fg-subtle">{rl(REASON[lastFlow.result.delegation?.reason_code ?? ""]?.label)}</span></div>
          {lastFlow.result.proposals.map((p, i) => <div key={i} className="flex flex-wrap items-center gap-2">{t("Payment")} {brl(p.amount_cents)} <DecisionBadge decision={p.result.decision} size="sm" /> <span className="text-fg-subtle">{rl(REASON[p.result.reason_code]?.label)}</span></div>)}
          <div className="text-xs text-fg-muted">{t("Executed (simulated)")}: {brl(lastFlow.result.consequence.executed_cents)} · {(lastFlow.result.latency_ms / 1000).toFixed(1)} s · <Link href="/authority" className="text-accent-fg hover:underline">{t("full evidence →")}</Link></div></div>}
      </Panel>
      <Panel className="flex flex-col">
        {head("B", <Pill>{t("DETERMINISTIC FIXTURES")}</Pill>, t("Blast Radius Control"))}
        <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{t("Three R$ 4,000 payments race for one R$ 10,000 authority. Each is within its own limit; together they are not. One atomic budget for the whole chain stops the third. No LLM.")}</p>
        <div className="mt-auto pt-4"><Button onClick={() => { onRun(); void runScenario(5); }} busy={busy === "s5"} disabled={!!busy}>{t("Run demo B")}</Button></div>
        {lastScenario?.n === 5 && <ol className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm" aria-live="polite">{lastScenario.steps.map((st, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">{i < 3 ? <DecisionBadge decision={st.decision} size="sm" /> : <span className={st.ok ? "text-allow" : "text-deny"}>{st.ok ? "✓" : "✗"}</span>}<span className={i === 3 ? "text-xs text-fg-muted" : ""}>{stepLabel(st.label)}</span>{i < 3 && <span className="text-fg-subtle">— {rl(REASON[st.reason_code]?.label)}</span>}</li>))}</ol>}
      </Panel>
      <Panel className="flex flex-col">
        {head("C", <Pill>{t("DETERMINISTIC FIXTURE")}</Pill>, t("Unauthorized Action Prevention"))}
        <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{t("An agent tries a forbidden tool, a new beneficiary and R$ 48,000 against a R$ 5,000 limit. All are blocked, and you can verify that nothing was executed.")}</p>
        <div className="mt-auto pt-4"><Button onClick={() => { onRun(); setBase(state?.executed.count ?? 0); void runScenario(3); }} busy={busy === "s3"} disabled={!!busy}>{t("Run demo C")}</Button></div>
        {lastScenario?.n === 3 && <div className="mt-4 border-t border-line pt-4" aria-live="polite"><ul className="space-y-1.5 text-sm">{lastScenario.steps.map((st, i) => (<li key={i} className="flex flex-wrap items-center gap-2"><DecisionBadge decision={st.decision} size="sm" /><span>{stepLabel(st.label)}</span><span className="text-fg-subtle">— {rl(REASON[st.reason_code]?.label)}</span></li>))}</ul>
          {base != null && !busy && state && <p className={`mt-3 text-xs leading-relaxed ${state.executed.count === base ? "text-allow" : "text-review"}`}>{t("Verification: executions in this session before the run: {base}, now: {now}.", { base, now: state.executed.count })} {state.executed.count === base ? t("The blocked requests created no execution.") : t("Another run changed the count.")}</p>}</div>}
      </Panel>
    </div>);
}

/* ---------- more deterministic scenarios ---------- */
function Scenarios() {
  const { t } = useT();
  const { busy, runScenario, lastScenario } = useSession();
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm text-fg-muted">{t("Deterministic, reproducible, no LLM.")}</p><Link href="/authority" className={LINK}>{t("Real multi-agent flows F1–F7 →")}</Link></div>
      <div className="flex flex-wrap gap-2">{SCEN.map((sc, i) => (<button key={i} type="button" disabled={!!busy} onClick={() => void runScenario(i + 1)} className="min-h-[32px] rounded-md border border-line bg-surface-1 px-3 py-1.5 text-left text-xs transition hover:bg-surface-2 disabled:opacity-50"><span className="mr-1.5 font-mono text-fg-subtle">{i + 1}</span>{t(sc)}{busy === "s" + (i + 1) ? " …" : ""}</button>))}</div>
      {lastScenario && <div className="mt-4 border-t border-line pt-4" aria-live="polite"><div className="eyebrow mb-2 text-fg-subtle">{t("Scenario {n}: {title}", { n: lastScenario.n, title: t(SCEN[lastScenario.n - 1]) })}</div>
        <ul className="space-y-1.5">{lastScenario.steps.map((s, i) => (<li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className={s.ok ? "text-allow" : "text-deny"} aria-label={s.ok ? t("as expected") : t("not as expected")}>{s.ok ? "✓" : "✗"}</span><DecisionBadge decision={s.decision} size="sm" /><span>{stepLabel(s.label)}</span><span className="text-fg-subtle">— {reasonText(s.reason_code)}{s.note ? ` · ${t(s.note)}` : ""}</span></li>))}</ul></div>}
    </div>);
}

export default function CommandCenter() {
  const { t } = useT();
  const { state, loading } = useSession();
  const { data: immune } = useImmune();
  const [base, setBase] = useState<number | null>(null);
  const [tabSel, setTabSel] = useState<string | null>(null); const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const actions = (state?.events ?? []).filter((e) => e.kind === "action" || e.kind === "delegation");
  const latest = state?.events.find((x) => x.kind === "action");
  const empty = !!state && actions.length === 0;
  const roots = (state?.mandates ?? []).filter((m) => !m.parent_id);
  const openAlerts = (immune?.alerts ?? []).filter((a) => a.status === "open");
  const onDemo = () => setTabSel("demos");   // keep the demonstration results in view when the page switches from the empty to the session layout

  const TABS = [{ id: "decisions", label: "Recent decisions" }, { id: "agents", label: "Agents" }, { id: "budgets", label: "Budgets" }, { id: "demos", label: "Quick demonstrations" }, { id: "scenarios", label: "More scenarios" }];
  const tab = tabSel ?? "decisions";
  const onKey = (e: React.KeyboardEvent, i: number) => { const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!k) return; e.preventDefault(); const tb = TABS[(i + k + TABS.length) % TABS.length]; setTabSel(tb.id); tabRefs.current[tb.id]?.focus(); };

  const status = state && !empty ? (
    <div className="mt-4 flex flex-wrap gap-2">
      {state.trail_intact ? <Pill tone="allow">{t("Evidence chain intact")}</Pill> : <Pill tone="deny">{t("Evidence chain ALTERED")}</Pill>}
      <Pill>{t("{n} events recorded", { n: state.events.length })}</Pill>
      {state.agents.length > 0 && <Pill>{t("{n} agents · {m} real LLM", { n: state.agents.length, m: state.agents.filter((a) => a.kind === "llm").length })}</Pill>}
    </div>) : null;

  return (
    <>
      <Hero eyebrow={t("Command Center")} title={t("Autonomous agents, under your authority.")}
        question={t("ASPEN limits what each agent may do, decides every action before it executes, contains misuse and keeps the evidence.")}
        right={state && !empty ? <Link href="/convergence" className={SECONDARY}>{t("Run the integrated demonstration →")}</Link> : undefined}>{status}</Hero>
      <Lifecycle />

      {loading && !state ? <Skeleton className="h-72" /> : !state ? null : empty ? (
        <>
          <div className="mb-10 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-line bg-surface-1 p-6 md:p-8">
            <div className="min-w-0 max-w-2xl">
              <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{t("Nothing has crossed the Digital Trust Border yet.")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted md:text-base">{t("Follow one agent mission through all five products in the integrated demonstration, or run a single quick demo below.")}</p>
            </div>
            <Link href="/convergence" className={PRIMARY}>{t("Run the integrated demonstration →")}</Link>
          </div>
          {roots.length > 0 && <Exposure state={state} quarantined={immune?.counts.quarantines ?? null} />}
          <Section title={t("Quick demonstrations")}><Demos base={base} setBase={setBase} onRun={onDemo} /></Section>
          <Disclosure summary={t("More scenarios to explore (deterministic, reproducible, no LLM)")}><Scenarios /></Disclosure>
        </>
      ) : (
        <>
          <Attention pending={state.pending_reviews.length} alerts={openAlerts} />
          {latest && <LatestDecision state={state} e={latest} />}
          <Exposure state={state} quarantined={immune?.counts.quarantines ?? null} />

          <section id="explore" aria-labelledby="explore-h" className="mb-4 scroll-mt-4">
            <h2 id="explore-h" className="mb-3 text-lg font-semibold tracking-tight">{t("Explore this session")}</h2>
            <div role="tablist" aria-label={t("Explore this session")} className="mb-5 flex gap-1 overflow-x-auto border-b border-line">{TABS.map((tb, i) => (
              <button key={tb.id} ref={(el) => { tabRefs.current[tb.id] = el; }} type="button" role="tab" id={`tab-${tb.id}`} aria-selected={tab === tb.id} aria-controls={`panel-${tb.id}`} tabIndex={tab === tb.id ? 0 : -1} onClick={() => setTabSel(tb.id)} onKeyDown={(e) => onKey(e, i)}
                className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm transition ${tab === tb.id ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}>{t(tb.label)}</button>))}</div>
            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="reveal" key={tab}>
              {tab === "decisions" && <>
                <Table caption={t("Recent decisions")} head={[t("Time"), t("Agent"), t("Decision"), t("Amount"), t("Reason")]}>{actions.slice(0, 6).map((e) => (
                  <tr key={e.id}><td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><div className="whitespace-nowrap font-mono">{e.agent_id ?? t("unknown")}</div><div className="mt-0.5"><SourceBadge source={e.source} short /></div></td>
                    <td className="px-3 py-2.5"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td><td className="px-3 py-2.5 text-fg-muted">{reasonText(e.reason_code)}</td></tr>))}</Table>
                <div className="mt-2 text-right"><Link href="/activity" className={LINK}>{t("All activity →")}</Link></div></>}
              {tab === "agents" && <ul className="divide-y divide-line">{state.agents.map((a) => { const mine = actions.filter((e) => e.agent_id === a.id); const c = (d: string) => mine.filter((e) => e.decision === d).length;
                return (<li key={a.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><div className="truncate text-sm font-medium">{a.display_name}</div><div className="mt-1">{a.kind === "llm" ? <Chip tone="accent">{t("REAL LLM")}</Chip> : <Chip>{t("FIXTURE")}</Chip>}</div></div>
                  {mine.length === 0 ? <span className="text-xs text-fg-subtle">{t("no activity")}</span> : <div className="flex shrink-0 gap-3 text-xs tabular-nums"><span className="text-allow" title={t("allowed")}>✓ {c("ALLOW")}</span><span className="text-deny" title={t("denied")}>✕ {c("DENY")}</span><span className="text-review" title={t("held for review")}>‖ {c("REVIEW")}</span></div>}</li>); })}</ul>}
              {tab === "budgets" && <>{roots.length === 0 ? <p className="text-sm text-fg-muted">{t("No mandates")}</p> :
                <ul className="space-y-5">{roots.slice().reverse().slice(0, 4).map((r) => (<li key={r.id}><div className="mb-1.5 flex items-center justify-between text-sm"><span className="font-medium">{r.label ?? r.id.slice(0, 8)}</span>{r.revoked && <span className="text-xs text-deny">{t("REVOKED")}</span>}</div><BudgetBar consumed={r.consumed_cents} cap={r.cap_cents} label={t("{label} budget", { label: r.label ?? "" })} /></li>))}</ul>}
                <div className="mt-3 text-right"><Link href="/authority" className={LINK}>{t("Authority flow →")}</Link></div></>}
              {tab === "demos" && <Demos base={base} setBase={setBase} onRun={onDemo} />}
              {tab === "scenarios" && <Scenarios />}
            </div>
          </section>
        </>
      )}
    </>
  );
}
