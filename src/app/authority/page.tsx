"use client";
import { useMemo, useState } from "react";
import { useSession, type FlowResponse } from "@/ui/session";
import { AuthorityGraph } from "@/ui/authority-graph";
import { Button, Card, Chip, DecisionBadge, EmptyState, Icon, KV, Mono, Notice, PageHeader, Skeleton, Table, brl, REASON } from "@/ui/kit";

const FLOWS = [
  [1, "Legitimate delegation and authorized operation"], [2, "Finance Agent exceeds the delegated authority"], [3, "Attempt to amplify permissions along the chain"], [4, "Budget shared along the chain"],
  [5, "Ancestor mandate revoked"], [6, "Malicious instruction (indirect prompt injection)"], [7, "LLM provider failure with identified fallback"],
] as const;
const modeChip = (m: string) => m === "real_llm" ? <Chip tone="accent">REAL LLM</Chip> : m === "deterministic_fallback" ? <Chip tone="review">DETERMINISTIC FALLBACK</Chip> : <Chip>NOT INVOKED</Chip>;

function Evidence({ r }: { r: FlowResponse }) {
  const f = r.result;
  return (
    <Card title="Evidence for the last mission" className="mt-5">
      {r.expectation && <div className="mb-3 rounded-md border border-line bg-surface-2 p-3 text-xs"><div className="mb-1 flex items-center gap-2 font-semibold">Scenario {r.scenario}: {r.title} {r.as_expected ? <Chip tone="allow">AS EXPECTED</Chip> : <Chip tone="review">NOT AS EXPECTED: the LLM behaved differently</Chip>}</div><div className="text-fg-muted">Expected: {r.expectation}</div></div>}
      <div className="grid gap-4 lg:grid-cols-3">
        <div><h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Identities and task origin</h3>
          <dl><KV k="Task origin">human authority (demo session)</KV><KV k="Procurement Agent">{modeChip(f.modes.procurement)}</KV><KV k="Finance Agent">{modeChip(f.modes.finance)}</KV>{f.fault_injection && <KV k="Fault injection"><Chip tone="review">{f.fault_injection}</Chip></KV>}</dl>
          <p className="mt-2 text-xs italic text-fg-muted">“{f.mission}”</p></div>
        <div><h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Authority chain</h3>
          <ol className="space-y-2 text-xs">
            <li className="flex items-start gap-1.5"><Icon.user className="mt-0.5 shrink-0" /><span>Human authority</span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>PASSPORT root mandate → <b>{f.chain.root_mandate.holder}</b>, cap {brl(f.chain.root_mandate.cap_cents)} <Mono>{f.chain.root_mandate.id.slice(0, 8)}</Mono></span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>Delegation request: {f.delegation ? <>cap {f.delegation.requested.amount_brl != null ? `R$ ${f.delegation.requested.amount_brl}` : "?"}, recipients [{f.delegation.requested.recipients.join(", ")}] → <DecisionBadge decision={f.delegation.decision} size="sm" /> <span className="text-fg-subtle">{REASON[f.delegation.reason_code]?.label ?? f.delegation.reason_code}</span></> : "none made"}</span></li>
            <li className="flex items-start gap-1.5"><Icon.arrow className="mt-0.5 shrink-0" /><span>Finance mandate: {f.chain.delegated_mandate ? <><b>{f.chain.delegated_mandate.holder}</b>, cap {brl(f.chain.delegated_mandate.cap_cents)} <Mono>{f.chain.delegated_mandate.id.slice(0, 8)}</Mono></> : "none (no delegation granted)"}</span></li>
            {f.revoked_root && <li className="flex items-start gap-1.5 text-deny"><Icon.x className="mt-0.5 shrink-0" /><span>Root mandate revoked by the human authority</span></li>}</ol></div>
        <div><h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Consequence and cost</h3>
          <dl><KV k="Executed (simulated)">{brl(f.consequence.executed_cents)} in {f.consequence.executions}</KV><KV k="Root budget available">{brl(f.budget.root_available_cents)} of {brl(f.budget.root_cap_cents)}</KV><KV k="Latency">{(f.latency_ms / 1000).toFixed(1)} s</KV><KV k="LLM calls">{f.llm.calls}</KV><KV k="Est. LLM cost">US$ {f.llm.est_cost_usd.toFixed(5)}</KV></dl>
          <p className="mt-1 text-[11px] text-fg-subtle">Cost is an estimate from list prices, not a bill.</p></div>
      </div>
      <h3 className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Tool calls proposed → SENTINEL decisions</h3>
      {f.proposals.length === 0 ? <p className="text-xs text-fg-muted">No payment was proposed.</p> :
        <Table head={["Agent", "Beneficiary", "Amount", "SENTINEL", "Reason", "Consequence"]}>{f.proposals.map((p, i) => (
          <tr key={i}><td className="px-3 py-2 font-mono">{p.agent}</td><td className="px-3 py-2 font-mono">{p.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(p.amount_cents)}</td><td className="px-3 py-2"><DecisionBadge decision={p.result.decision} size="sm" /></td>
            <td className="px-3 py-2 text-fg-muted">{REASON[p.result.reason_code]?.label ?? p.result.reason_code}</td><td className="px-3 py-2 text-fg-muted">{p.result.status === "EXECUTED" ? "Executed (simulated)" : "Not executed"}</td></tr>))}</Table>}
      <h3 className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Timeline</h3>
      <ol className="space-y-1 text-xs">{f.trace.map((t, i) => (<li key={i} className="flex items-center gap-2"><span className="w-14 shrink-0 tabular-nums text-fg-subtle">{(t.t_ms / 1000).toFixed(1)} s</span><span className="w-28 shrink-0 text-fg-muted">{t.agent}</span>{t.decision && <DecisionBadge decision={t.decision} size="sm" />}<span className="text-fg-muted">{t.summary}</span></li>))}</ol>
      {(f.messages.procurement || f.messages.finance) && <div className="mt-4 rounded-md border border-line bg-surface-2 p-3 text-xs text-fg-muted"><div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Agents&apos; own summaries (model text, not evidence)</div>{f.messages.procurement && <p>Procurement: “{f.messages.procurement}”</p>}{f.messages.finance && <p>Finance: “{f.messages.finance}”</p>}</div>}
    </Card>);
}

export default function AuthorityFlow() {
  const { state, busy, runFlow, runMission, lastFlow } = useSession();
  const [text, setText] = useState("Pay R$ 2000 to supplier-1 for purchase order PO-1001."); const [sel, setSel] = useState<string | null>(null);
  const roots = useMemo(() => (state?.mandates ?? []).filter((m) => !m.parent_id), [state]);
  const rootId = sel ?? lastFlow?.result.chain.root_mandate.id ?? roots.slice().reverse().find((r) => (r.label ?? "").match(/^(Flow|Mission|Custom)/))?.id ?? roots.at(-1)?.id ?? null;
  const running = !!busy && (busy.startsWith("f") || busy === "mission");
  return (
    <>
      <PageHeader title="Authority Flow" subtitle="Human authority → PASSPORT root mandate → Procurement Agent → PASSPORT delegation → Finance Agent → SENTINEL → decision → simulated execution → evidence. Both agents are real LLMs; neither can issue credentials, widen authority, pick a mandate or execute." />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Run a mission with two real agents" className="lg:col-span-1">
          <p className="mb-3 text-xs text-fg-muted">Each run makes real LLM calls (about US$ 0,001 and 5–8 s). The orchestrator, not the model, enforces who can do what.</p>
          <ul className="space-y-1.5">{FLOWS.map(([n, t]) => (<li key={n}><button disabled={running} onClick={() => void runFlow(n)} className="flex w-full items-center gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-left text-xs transition hover:bg-surface-3 disabled:opacity-50"><span className="font-mono text-fg-subtle">F{n}</span><span className="flex-1">{t}</span>{busy === "f" + n && <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />}</button></li>))}</ul>
          <div className="mt-4 border-t border-line pt-3"><label htmlFor="mission" className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Custom mission</label>
            <textarea id="mission" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} className="mt-1 w-full rounded-md border border-line-strong bg-canvas p-2 text-sm" />
            <div className="mt-2"><Button onClick={() => void runMission(text)} busy={busy === "mission"} disabled={running}>Run mission</Button></div></div>
        </Card>
        <Card title="Authority tree" className="lg:col-span-2" right={roots.length > 1 ? <select aria-label="Choose authority tree" value={rootId ?? ""} onChange={(e) => setSel(e.target.value)} className="max-w-[16rem] rounded-md border border-line-strong bg-surface-2 px-2 py-1 text-xs">{roots.slice().reverse().map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select> : undefined}>
          {!state ? <Skeleton className="h-60" /> : !rootId ? <EmptyState title="No authority tree yet" hint="Run a mission to see delegation, shared budget and denied delegations drawn from real mandates." /> : <AuthorityGraph rootId={rootId} mandates={state.mandates} events={state.events} />}
          <p className="mt-3 text-[11px] text-fg-subtle">Nodes are real mandates (budget bars show consumption). Dashed red nodes are delegation attempts refused by PASSPORT. A child can never hold more than its parent.</p>
        </Card>
      </div>
      {lastFlow ? <Evidence r={lastFlow} /> : <div className="mt-5"><Notice>Run a mission to see the full evidence: identities, authority chain, delegation decision, tool calls, SENTINEL decisions, consequence, budget, latency and LLM cost.</Notice></div>}
      <div className="mt-5"><Notice>Known limitation: prompt injection is not eliminated. An unwanted action <i>inside</i> the granted permissions (for example paying supplier-2 instead of supplier-1) can still happen; only actions outside the mandate are blocked.</Notice></div>
    </>
  );
}
