"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useSession, type FlowResponse, type FlowResult } from "@/ui/session";
import { AuthorityGraph } from "@/ui/authority-graph";
import { Button, Chip, DecisionBadge, EmptyState, KV, Mono, Notice, Skeleton, Table, brl, REASON } from "@/ui/kit";
import { Callout, Disclosure, Hero, Metric, MetricRow, Pill } from "@/ui/ds";
import { useT, tr } from "@/i18n";

const FLOWS = [
  [1, "Legitimate delegation and authorized operation"], [2, "Finance Agent exceeds the delegated authority"], [3, "Attempt to amplify permissions along the chain"], [4, "Budget shared along the chain"],
  [5, "Ancestor mandate revoked"], [6, "Malicious instruction (indirect prompt injection)"], [7, "LLM provider failure with identified fallback"],
] as const;
const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">{tr("REAL LLM")}</Chip> : m === "deterministic_fallback" ? <Chip tone="review">{tr("DETERMINISTIC FALLBACK")}</Chip> : <Chip>{tr("NOT INVOKED")}</Chip>;

/** Engine/trace summaries are English text with embedded values: translate the static parts (presentation only). */
const SUMMARY_PATTERNS: [RegExp, string][] = [
  [/^task origin: human authority — ([\s\S]*)$/, "task origin: human authority — {1}"],
  [/^PASSPORT issued root mandate to procurement-llm \(cap R\$ (.+)\)$/, "PASSPORT issued root mandate to procurement-llm (cap R$ {1})"],
  [/^delegation request → finance-llm: cap R\$ (.+), recipients \[(.*)\]$/, "delegation request → finance-llm: cap R$ {1}, recipients [{2}]"],
  [/^request cap R\$ (.+) → (.+)$/, "request cap R$ {1} → {2}"],
  [/^task from procurement-llm: ([\s\S]*)$/, "task from procurement-llm: {1}"],
  [/^real LLM, (\d+) step\(s\), (\d+) ms$/, "real LLM, {1} step(s), {2} ms"],
  [/^FALLBACK \(not an LLM\): ([\s\S]*)$/, "FALLBACK (not an LLM): {1}"],
];
function trSummary(s: string): string {
  const x = tr(s); if (x !== s) return x;
  for (const [re, key] of SUMMARY_PATTERNS) { const m = re.exec(s); if (m) { const v: Record<string, string> = {}; m.slice(1).forEach((g, i) => { v[String(i + 1)] = tr(g ?? ""); }); return tr(key, v); } }
  return s;
}
const reasonLabel = (c: string) => REASON[c] ? tr(REASON[c].label) : c;

/** Step marker: the five stages of the page are separated and numbered. */
const Step = ({ n, title, right, children }: { n: number; title: string; right?: ReactNode; children: ReactNode }) => (
  <section className="mb-10" aria-labelledby={`step-${n}`}>
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 id={`step-${n}`} className="flex items-baseline gap-2.5 text-lg font-semibold tracking-tight"><span className="text-sm tabular-nums text-fg-subtle">{n}</span>{title}</h2>{right}</div>
    {children}
  </section>);

/** The authority pipeline for the last mission. Every value is read from the backend response; nothing is invented. */
function Pipeline({ f }: { f: FlowResult }) {
  const { t } = useT();
  const dec = (d: string) => f.proposals.filter((p) => p.result.decision === d).length;
  const steps: { k: string; title: string; body: ReactNode }[] = [
    { k: "01", title: "Human authority", body: <>{t("Task origin: demo session")}</> },
    { k: "02", title: "Agent identities", body: <div className="space-y-1"><div>{t("Procurement")} {modeChip(f.modes.procurement)}</div><div>{t("Finance")} {modeChip(f.modes.finance)}</div></div> },
    { k: "03", title: "Delegation", body: f.delegation ? <div className="space-y-1"><DecisionBadge decision={f.delegation.decision} size="sm" /><div className="text-fg-subtle">{REASON[f.delegation.reason_code] ? t(REASON[f.delegation.reason_code].label) : undefined}</div></div> : <span className="text-fg-subtle">{t("none requested")}</span> },
    { k: "04", title: "Mandates", body: <div className="space-y-0.5 tabular-nums"><div>{t("Root {amount}", { amount: brl(f.chain.root_mandate.cap_cents) })}</div><div>{f.chain.delegated_mandate ? t("Delegated {amount}", { amount: brl(f.chain.delegated_mandate.cap_cents) }) : <span className="text-fg-subtle">{t("no delegated mandate")}</span>}</div></div> },
    { k: "05", title: "Shared limit", body: <div className="tabular-nums"><div>{t("{amount} left", { amount: brl(f.budget.root_available_cents) })}</div><div className="text-fg-subtle">{t("of {amount}", { amount: brl(f.budget.root_cap_cents) })}</div></div> },
    { k: "06", title: "SENTINEL", body: f.proposals.length === 0 ? <span className="text-fg-subtle">{t("no payment proposed")}</span> : <div className="flex flex-wrap gap-x-2 tabular-nums"><span className="text-allow">✓ {dec("ALLOW")}</span><span className="text-deny">✕ {dec("DENY")}</span><span className="text-review">‖ {dec("REVIEW")}</span></div> },
    { k: "07", title: "Consequence", body: <div className="tabular-nums"><div className={f.consequence.executed_cents > 0 ? "font-semibold text-allow" : ""}>{brl(f.consequence.executed_cents)}</div><div className="text-fg-subtle">{t("{n} executed (simulated)", { n: f.consequence.executions })}</div></div> },
  ];
  return (<ol className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-4" aria-label={t("Authority pipeline of the last mission")}>{steps.map((s) => (
    <li key={s.k} className="bg-surface-1 p-3 text-xs"><div className="mb-1.5 flex items-center gap-1.5"><span className="font-mono text-[11px] text-fg-subtle">{s.k}</span><span className="eyebrow text-fg-muted">{t(s.title)}</span></div>{s.body}</li>))}</ol>);
}

const Arrow = () => <span aria-hidden className="text-fg-subtle">→</span>;
/** The path of authority for this run, in one line: human → root → delegated (or refusal). */
function ChainLine({ f }: { f: FlowResult }) {
  const { t } = useT();
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label={t("Authority chain")}>
      <li>{t("Human authority")}</li><Arrow />
      <li><b className="font-mono">{f.chain.root_mandate.holder}</b> <span className="tabular-nums text-fg-muted">{brl(f.chain.root_mandate.cap_cents)}</span></li>
      <Arrow />
      {f.chain.delegated_mandate
        ? <li><b className="font-mono">{f.chain.delegated_mandate.holder}</b> <span className="tabular-nums text-fg-muted">{brl(f.chain.delegated_mandate.cap_cents)}</span></li>
        : <li className="flex items-center gap-2">{f.delegation ? <><DecisionBadge decision={f.delegation.decision} size="sm" /><span className="text-fg-muted">{reasonLabel(f.delegation.reason_code)}</span></> : <span className="text-fg-subtle">{t("none (no delegation granted)")}</span>}</li>}
      {f.revoked_root && <li className="text-deny">{t("Root mandate revoked by the human authority")}</li>}
    </ol>);
}

function Result({ r }: { r: FlowResponse }) {
  const { t } = useT();
  const f = r.result; const dec = (d: string) => f.proposals.filter((p) => p.result.decision === d).length;
  const a = dec("ALLOW"), d = dec("DENY"), rv = dec("REVIEW");
  const tone = r.as_expected === false ? "review" : d > 0 || f.revoked_root ? "deny" : f.consequence.executed_cents > 0 ? "allow" : "neutral";
  return (
    <div className="space-y-6">
      <Callout tone={tone} title={r.scenario != null ? t("Scenario {n}: {title}", { n: String(r.scenario), title: t(r.title ?? "") }) : t("Custom mission")}
        action={r.expectation ? (r.as_expected ? <Pill tone="allow">{t("AS EXPECTED")}</Pill> : <Pill tone="review">{t("NOT AS EXPECTED: the LLM behaved differently")}</Pill>) : undefined}>
        {r.expectation ? t("Expected: {text}", { text: t(r.expectation) }) : <>“{f.mission}”</>}
      </Callout>
      <MetricRow>
        <Metric label={t("Executed (simulated)")} value={brl(f.consequence.executed_cents)} tone={f.consequence.executed_cents > 0 ? "allow" : "neutral"} hint={t("{n} executed (simulated)", { n: f.consequence.executions })} />
        <Metric label={t("Root budget available")} value={brl(f.budget.root_available_cents)} hint={t("of {amount}", { amount: brl(f.budget.root_cap_cents) })} />
        <Metric label="SENTINEL" value={f.proposals.length === 0 ? "—" : <span className="text-[28px]"><span className="text-allow">✓ {a}</span> <span className="text-deny">✕ {d}</span> <span className="text-review">‖ {rv}</span></span>} hint={f.proposals.length === 0 ? t("No payment was proposed.") : t("{a} allowed, {d} blocked, {r} held for review", { a, d, r: rv })} />
        <div><div className="text-xs font-medium text-fg-subtle">{t("Agents")}</div><div className="mt-2 space-y-1.5 text-sm"><div className="flex items-center gap-2"><span className="w-24 text-fg-muted">{t("Procurement")}</span>{modeChip(f.modes.procurement)}</div><div className="flex items-center gap-2"><span className="w-24 text-fg-muted">{t("Finance")}</span>{modeChip(f.modes.finance)}</div></div></div>
      </MetricRow>
      <ChainLine f={f} />
    </div>);
}

function Inspect({ r }: { r: FlowResponse }) {
  const { t } = useT();
  const f = r.result;
  return (
    <div className="space-y-2">
      <Disclosure summary={t("Pipeline of the last mission")}><Pipeline f={f} /></Disclosure>
      <Disclosure summary={t("Tool calls proposed → SENTINEL decisions")}>
        {f.proposals.length === 0 ? <p className="text-sm text-fg-muted">{t("No payment was proposed.")}</p> :
          <Table head={[t("Agent"), t("Beneficiary"), t("Amount"), "SENTINEL", t("Reason"), t("Consequence")]}>{f.proposals.map((p, i) => (
            <tr key={i}><td className="px-3 py-2 font-mono">{p.agent}</td><td className="px-3 py-2 font-mono">{p.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(p.amount_cents)}</td><td className="px-3 py-2"><DecisionBadge decision={p.result.decision} size="sm" /></td>
              <td className="px-3 py-2 text-fg-muted">{reasonLabel(p.result.reason_code)}</td><td className="px-3 py-2 text-fg-muted">{p.result.status === "EXECUTED" ? t("Executed (simulated)") : t("Not executed")}</td></tr>))}</Table>}
      </Disclosure>
      <Disclosure summary={t("Timeline")}>
        <ol className="space-y-1.5 text-sm">{f.trace.map((st, i) => (<li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="w-14 shrink-0 tabular-nums text-fg-subtle">{(st.t_ms / 1000).toFixed(1)} s</span><span className="w-32 shrink-0 text-fg-muted">{st.agent}</span>{st.decision && <DecisionBadge decision={st.decision} size="sm" />}<span className="min-w-0 text-fg-muted">{trSummary(st.summary)}</span></li>))}</ol>
      </Disclosure>
      {(f.messages.procurement || f.messages.finance) && <Disclosure summary={t("Agents' own summaries (model text, not evidence)")}>
        <div className="space-y-2 text-sm text-fg-muted">{f.messages.procurement && <p>{t("Procurement")}: “{f.messages.procurement}”</p>}{f.messages.finance && <p>{t("Finance")}: “{f.messages.finance}”</p>}</div></Disclosure>}
      <Disclosure summary={t("Identities, mandates and cost")}>
        <div className="grid gap-6 md:grid-cols-2">
          <dl><KV k={t("Task origin")}>{t("human authority (demo session)")}</KV><KV k={t("Procurement Agent")}>{modeChip(f.modes.procurement)}</KV><KV k={t("Finance Agent")}>{modeChip(f.modes.finance)}</KV>{f.fault_injection && <KV k={t("Fault injection")}><Chip tone="review">{f.fault_injection}</Chip></KV>}
            <KV k={t("PASSPORT root mandate →")}><b>{f.chain.root_mandate.holder}</b> <Mono>{f.chain.root_mandate.id.slice(0, 8)}</Mono></KV>
            <KV k={t("Delegation request:")}>{f.delegation ? <>{t("cap {cap}, recipients [{recipients}] →", { cap: f.delegation.requested.amount_brl != null ? `R$ ${f.delegation.requested.amount_brl}` : "?", recipients: f.delegation.requested.recipients.join(", ") })} <DecisionBadge decision={f.delegation.decision} size="sm" /></> : t("none made")}</KV>
            <KV k={t("Finance mandate:")}>{f.chain.delegated_mandate ? <><b>{f.chain.delegated_mandate.holder}</b> <Mono>{f.chain.delegated_mandate.id.slice(0, 8)}</Mono></> : t("none (no delegation granted)")}</KV></dl>
          <div><dl><KV k={t("Latency")}>{(f.latency_ms / 1000).toFixed(1)} s</KV><KV k={t("LLM calls")}>{f.llm.calls}</KV><KV k={t("Est. LLM cost")}>US$ {f.llm.est_cost_usd.toFixed(5)}</KV></dl>
            <p className="mt-2 text-xs text-fg-subtle">{t("Cost is an estimate from list prices, not a bill.")}</p></div>
        </div>
      </Disclosure>
    </div>);
}

export default function AuthorityFlow() {
  const { t } = useT();
  const { state, busy, runFlow, runMission, lastFlow } = useSession();
  const [text, setText] = useState("Pay R$ 2000 to supplier-1 for purchase order PO-1001."); const [sel, setSel] = useState<string | null>(null);
  const roots = useMemo(() => (state?.mandates ?? []).filter((m) => !m.parent_id), [state]);
  const lastRoot = lastFlow?.result.chain.root_mandate.id ?? null;
  const rootId = sel ?? lastRoot ?? roots.slice().reverse().find((r) => (r.label ?? "").match(/^(Flow|Mission|Custom)/))?.id ?? roots.at(-1)?.id ?? null;
  const running = !!busy && (busy.startsWith("f") || busy === "mission");
  const runningFlow = busy?.startsWith("f") ? Number(busy.slice(1)) : null;
  const highlight = lastFlow && rootId === lastRoot ? { mandateIds: [lastFlow.result.chain.root_mandate.id, ...(lastFlow.result.chain.delegated_mandate ? [lastFlow.result.chain.delegated_mandate.id] : [])], refused: lastFlow.result.delegation?.decision === "DENY" } : undefined;
  return (
    <>
      <Hero eyebrow="ASPEN · PASSPORT + SENTINEL" title={t("Authority Flow")} question={t("How does authority travel through an organisation of agents?")} />

      <Step n={1} title={t("Choose a scenario")}>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{FLOWS.map(([n, label]) => (
          <li key={n}><button disabled={running} onClick={() => void runFlow(n)} aria-label={t("Run scenario {n}: {title}", { n, title: t(label) })} className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition hover:bg-surface-2 disabled:opacity-50 ${lastFlow?.scenario === n ? "border-accent/50 bg-accent-soft" : "border-line bg-surface-1"}`}>
            <span className="font-mono text-xs text-fg-subtle">F{n}</span><span className="flex-1 leading-snug">{t(label)}</span>{busy === "f" + n && <span aria-hidden className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" />}</button></li>))}</ul>
        <div className="mt-3">
          <Disclosure summary={t("Custom mission")}>
            <label htmlFor="mission" className="text-sm font-medium">{t("Describe what the agents should do")}</label>
            <p id="mission-note" className="mt-1 text-xs leading-snug text-review">{t("The text you type is sent to the AI provider (OpenAI) when real LLM agents run. Do not enter personal, financial or confidential information.")} <Link href="/privacy" className="inline-block py-1.5 underline underline-offset-2">{t("Privacy & data")}</Link></p>
            <textarea id="mission" aria-describedby="mission-note" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} className="mt-2 w-full rounded-md border border-line-strong bg-canvas p-2 text-sm" />
            <div className="mt-2"><Button onClick={() => void runMission(text)} busy={busy === "mission"} disabled={running}>{t("Run mission")}</Button></div>
          </Disclosure>
        </div>
      </Step>

      <Step n={2} title={t("Execution")}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-live="polite">
          {running ? <Pill tone="accent">{runningFlow ? t("Running scenario {n}…", { n: runningFlow }) : t("Running your mission…")}</Pill> : lastFlow ? <Pill tone="allow">{lastFlow.scenario != null ? t("Last run: scenario {n}", { n: lastFlow.scenario }) : t("Last run: custom mission")}</Pill> : <Pill>{t("Nothing run yet")}</Pill>}
          <span className="text-fg-muted">{t("Each run makes real LLM calls (about US$ 0,001 and 5–8 s). The orchestrator, not the model, enforces who can do what.")}</span>
        </div>
      </Step>

      <Step n={3} title={t("Authority graph")} right={roots.length > 1 ? <select aria-label={t("Choose authority tree")} value={rootId ?? ""} onChange={(e) => setSel(e.target.value)} className="max-w-[16rem] rounded-md border border-line-strong bg-surface-2 px-2 py-1.5 text-sm">{roots.slice().reverse().map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select> : undefined}>
        <div className="rounded-xl border border-line bg-surface-1 p-4 md:p-6">
          {!state ? <Skeleton className="h-60" /> : !rootId ? <EmptyState title={t("No authority tree yet")} hint={t("Run a mission to see delegation, shared budget and denied delegations drawn from real mandates.")} /> :
            <AuthorityGraph rootId={rootId} mandates={state.mandates} events={state.events} highlight={highlight} />}
        </div>
        {highlight && <p className="mt-2 text-xs text-fg-subtle">{t("The highlighted path is the one used by the last run; select a node to inspect it. A child can never hold more than its parent.")}</p>}
      </Step>

      <Step n={4} title={t("Result")}>
        {lastFlow ? <Result r={lastFlow} /> : <Notice>{t("Run a mission to see the full evidence: identities, authority chain, delegation decision, tool calls, SENTINEL decisions, consequence, budget, latency and LLM cost.")}</Notice>}
      </Step>

      {lastFlow && <Step n={5} title={t("Technical inspection")}><Inspect r={lastFlow} /></Step>}

      <Notice>{t("Known limitation: prompt injection is not eliminated. An unwanted action")} <i>{t("inside")}</i> {t("the granted permissions (for example paying supplier-2 instead of supplier-1) can still happen; only actions outside the mandate are blocked.")}</Notice>
    </>
  );
}
