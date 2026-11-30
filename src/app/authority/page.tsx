"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useSession, type FlowResponse } from "@/ui/session";
import { AuthorityGraph } from "@/ui/authority-graph";
import { Button, Card, Chip, DecisionBadge, EmptyState, Icon, KV, Mono, Notice, PageHeader, Skeleton, Table, brl, REASON } from "@/ui/kit";
import type { FlowResult } from "@/ui/session";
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
  return (<ol className="mb-5 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-7" aria-label={t("Authority pipeline of the last mission")}>{steps.map((s) => (
    <li key={s.k} className="bg-surface-1 p-3 text-xs"><div className="mb-1.5 flex items-center gap-1.5"><span className="font-mono text-[11px] text-fg-subtle">{s.k}</span><span className="eyebrow text-fg-muted">{t(s.title)}</span></div>{s.body}</li>))}</ol>);
}

function Evidence({ r }: { r: FlowResponse }) {
  const { t } = useT();
  const f = r.result;
  return (
    <Card title={t("Evidence for the last mission")} className="mt-5">
      <Pipeline f={f} />
      {r.expectation && <div className="mb-3 rounded-md border border-line bg-surface-2 p-3 text-xs"><div className="mb-1 flex items-center gap-2 font-semibold">{t("Scenario {n}: {title}", { n: String(r.scenario), title: t(r.title ?? "") })} {r.as_expected ? <Chip tone="allow">{t("AS EXPECTED")}</Chip> : <Chip tone="review">{t("NOT AS EXPECTED: the LLM behaved differently")}</Chip>}</div><div className="text-fg-muted">{t("Expected: {text}", { text: t(r.expectation) })}</div></div>}
      <div className="grid gap-4 lg:grid-cols-3">
        <div><h3 className="mb-1 eyebrow text-fg-subtle">{t("Identities and task origin")}</h3>
          <dl><KV k={t("Task origin")}>{t("human authority (demo session)")}</KV><KV k={t("Procurement Agent")}>{modeChip(f.modes.procurement)}</KV><KV k={t("Finance Agent")}>{modeChip(f.modes.finance)}</KV>{f.fault_injection && <KV k={t("Fault injection")}><Chip tone="review">{f.fault_injection}</Chip></KV>}</dl>
          <p className="mt-2 text-xs italic text-fg-muted">“{f.mission}”</p></div>
        <div><h3 className="mb-1 eyebrow text-fg-subtle">{t("Authority chain")}</h3>
          <ol className="space-y-2 text-xs">
            <li className="flex items-start gap-1.5"><Icon.user className="mt-0.5 shrink-0" /><span>{t("Human authority")}</span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>{t("PASSPORT root mandate →")} <b>{f.chain.root_mandate.holder}</b>{t(", cap {cap}", { cap: brl(f.chain.root_mandate.cap_cents) })} <Mono>{f.chain.root_mandate.id.slice(0, 8)}</Mono></span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>{t("Delegation request:")} {f.delegation ? <>{t("cap {cap}, recipients [{recipients}] →", { cap: f.delegation.requested.amount_brl != null ? `R$ ${f.delegation.requested.amount_brl}` : "?", recipients: f.delegation.requested.recipients.join(", ") })} <DecisionBadge decision={f.delegation.decision} size="sm" /> <span className="text-fg-subtle">{REASON[f.delegation.reason_code] ? t(REASON[f.delegation.reason_code].label) : f.delegation.reason_code}</span></> : t("none made")}</span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>{t("Finance mandate:")} {f.chain.delegated_mandate ? <><b>{f.chain.delegated_mandate.holder}</b>{t(", cap {cap}", { cap: brl(f.chain.delegated_mandate.cap_cents) })} <Mono>{f.chain.delegated_mandate.id.slice(0, 8)}</Mono></> : t("none (no delegation granted)")}</span></li>
            {f.revoked_root && <li className="flex items-start gap-1.5 text-deny"><Icon.x className="mt-0.5 shrink-0" /><span>{t("Root mandate revoked by the human authority")}</span></li>}</ol></div>
        <div><h3 className="mb-1 eyebrow text-fg-subtle">{t("Consequence and cost")}</h3>
          <dl><KV k={t("Executed (simulated)")}>{t("{amount} in {n}", { amount: brl(f.consequence.executed_cents), n: f.consequence.executions })}</KV><KV k={t("Root budget available")}>{t("{a} of {b}", { a: brl(f.budget.root_available_cents), b: brl(f.budget.root_cap_cents) })}</KV><KV k={t("Latency")}>{(f.latency_ms / 1000).toFixed(1)} s</KV><KV k={t("LLM calls")}>{f.llm.calls}</KV><KV k={t("Est. LLM cost")}>US$ {f.llm.est_cost_usd.toFixed(5)}</KV></dl>
          <p className="mt-1 text-[11px] text-fg-subtle">{t("Cost is an estimate from list prices, not a bill.")}</p></div>
      </div>
      <h3 className="mb-1 mt-4 eyebrow text-fg-subtle">{t("Tool calls proposed → SENTINEL decisions")}</h3>
      {f.proposals.length === 0 ? <p className="text-xs text-fg-muted">{t("No payment was proposed.")}</p> :
        <Table head={[t("Agent"), t("Beneficiary"), t("Amount"), "SENTINEL", t("Reason"), t("Consequence")]}>{f.proposals.map((p, i) => (
          <tr key={i}><td className="px-3 py-2 font-mono">{p.agent}</td><td className="px-3 py-2 font-mono">{p.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(p.amount_cents)}</td><td className="px-3 py-2"><DecisionBadge decision={p.result.decision} size="sm" /></td>
            <td className="px-3 py-2 text-fg-muted">{REASON[p.result.reason_code] ? t(REASON[p.result.reason_code].label) : p.result.reason_code}</td><td className="px-3 py-2 text-fg-muted">{p.result.status === "EXECUTED" ? t("Executed (simulated)") : t("Not executed")}</td></tr>))}</Table>}
      <h3 className="mb-1 mt-4 eyebrow text-fg-subtle">{t("Timeline")}</h3>
      <ol className="space-y-1 text-xs">{f.trace.map((st, i) => (<li key={i} className="flex items-center gap-2"><span className="w-14 shrink-0 tabular-nums text-fg-subtle">{(st.t_ms / 1000).toFixed(1)} s</span><span className="w-28 shrink-0 text-fg-muted">{st.agent}</span>{st.decision && <DecisionBadge decision={st.decision} size="sm" />}<span className="text-fg-muted">{trSummary(st.summary)}</span></li>))}</ol>
      {(f.messages.procurement || f.messages.finance) && <div className="mt-4 rounded-md border border-line bg-surface-2 p-3 text-xs text-fg-muted"><div className="mb-1 eyebrow text-fg-subtle">{t("Agents' own summaries (model text, not evidence)")}</div>{f.messages.procurement && <p>{t("Procurement")}: “{f.messages.procurement}”</p>}{f.messages.finance && <p>{t("Finance")}: “{f.messages.finance}”</p>}</div>}
    </Card>);
}

export default function AuthorityFlow() {
  const { t } = useT();
  const { state, busy, runFlow, runMission, lastFlow } = useSession();
  const [text, setText] = useState("Pay R$ 2000 to supplier-1 for purchase order PO-1001."); const [sel, setSel] = useState<string | null>(null);
  const roots = useMemo(() => (state?.mandates ?? []).filter((m) => !m.parent_id), [state]);
  const rootId = sel ?? lastFlow?.result.chain.root_mandate.id ?? roots.slice().reverse().find((r) => (r.label ?? "").match(/^(Flow|Mission|Custom)/))?.id ?? roots.at(-1)?.id ?? null;
  const running = !!busy && (busy.startsWith("f") || busy === "mission");
  return (
    <>
      <PageHeader eyebrow="ASPEN · PASSPORT + SENTINEL" title={t("Authority Flow")} subtitle={t("From the original human authority to the recorded consequence: identities, delegation, mandates, shared limit and SENTINEL decisions. Both agents are real LLMs; neither can issue credentials, widen authority, pick a mandate or execute.")} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title={t("Run a mission with two real agents")} className="lg:col-span-1">
          <p className="mb-3 text-xs text-fg-muted">{t("Each run makes real LLM calls (about US$ 0,001 and 5–8 s). The orchestrator, not the model, enforces who can do what.")}</p>
          <ul className="space-y-1.5">{FLOWS.map(([n, label]) => (<li key={n}><button disabled={running} onClick={() => void runFlow(n)} className="flex w-full items-center gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="font-mono text-fg-subtle">F{n}</span><span className="flex-1">{t(label)}</span>{busy === "f" + n && <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />}</button></li>))}</ul>
          <div className="mt-4 border-t border-line pt-3"><label htmlFor="mission" className="eyebrow text-fg-subtle">{t("Custom mission")}</label>
            <p id="mission-note" className="mt-1 text-[11px] leading-snug text-review">{t("The text you type is sent to the AI provider (OpenAI) when real LLM agents run. Do not enter personal, financial or confidential information.")} <Link href="/privacy" className="inline-block py-1.5 underline underline-offset-2">{t("Privacy & data")}</Link></p>
            <textarea id="mission" aria-describedby="mission-note" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} className="mt-1 w-full rounded-md border border-line-strong bg-canvas p-2 text-sm" />
            <div className="mt-2"><Button onClick={() => void runMission(text)} busy={busy === "mission"} disabled={running}>{t("Run mission")}</Button></div></div>
        </Card>
        <Card title={t("Authority tree")} className="lg:col-span-2" right={roots.length > 1 ? <select aria-label={t("Choose authority tree")} value={rootId ?? ""} onChange={(e) => setSel(e.target.value)} className="max-w-[16rem] rounded-md border border-line-strong bg-surface-2 px-2 py-1 text-xs">{roots.slice().reverse().map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select> : undefined}>
          {!state ? <Skeleton className="h-60" /> : !rootId ? <EmptyState title={t("No authority tree yet")} hint={t("Run a mission to see delegation, shared budget and denied delegations drawn from real mandates.")} /> : <AuthorityGraph rootId={rootId} mandates={state.mandates} events={state.events} />}
          <p className="mt-3 text-[11px] text-fg-subtle">{t("Nodes are real mandates (budget bars show consumption). Dashed red nodes are delegation attempts refused by PASSPORT. A child can never hold more than its parent.")}</p>
        </Card>
      </div>
      {lastFlow ? <Evidence r={lastFlow} /> : <div className="mt-5"><Notice>{t("Run a mission to see the full evidence: identities, authority chain, delegation decision, tool calls, SENTINEL decisions, consequence, budget, latency and LLM cost.")}</Notice></div>}
      <div className="mt-5"><Notice>{t("Known limitation: prompt injection is not eliminated. An unwanted action")} <i>{t("inside")}</i> {t("the granted permissions (for example paying supplier-2 instead of supplier-1) can still happen; only actions outside the mandate are blocked.")}</Notice></div>
    </>
  );
}
