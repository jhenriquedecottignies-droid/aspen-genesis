"use client";
import { useSession, type Mandate } from "@/ui/session";
import { BudgetBar, Card, Chip, EmptyState, Icon, KV, Mono, Notice, PageHeader, Skeleton, brl } from "@/ui/kit";

const ROLE: Record<string, string> = { "agent-a": "Fixture agent · procurement desk A", "agent-b": "Fixture agent · procurement desk B", "agent-c": "Fixture agent · procurement desk C",
  "procurement-llm": "Real LLM agent · interprets missions, requests delegation", "finance-llm": "Real LLM agent · executes delegated payments" };

/** Walks parent_id up to the root: human authority → … → this mandate. Real data only. */
function chainOf(m: Mandate, all: Mandate[]): Mandate[] { const out: Mandate[] = [m]; let cur: Mandate | undefined = m;
  while (cur?.parent_id) { cur = all.find((x) => x.id === cur!.parent_id); if (cur) out.unshift(cur); else break; } return out; }

function MandateBlock({ m, all }: { m: Mandate; all: Mandate[] }) {
  const expired = new Date(m.expires_at) < new Date(); const chain = chainOf(m, all); const kids = all.filter((k) => k.parent_id === m.id).length;
  return (
    <li className="rounded-md border border-line bg-surface-2 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="eyebrow text-fg-subtle">Mandate</span><span className="text-sm font-medium">{m.label ?? "authority"}</span></div>
        <span className="flex gap-1">{m.revoked && <Chip tone="deny">REVOKED</Chip>}{expired && <Chip tone="review">EXPIRED</Chip>}{!m.revoked && !expired && <Chip tone="allow">ACTIVE</Chip>}{m.parent_id ? <Chip tone="accent">DELEGATED</Chip> : <Chip>ROOT</Chip>}</span></div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted" aria-label="Chain of authority">
        <span className="inline-flex items-center gap-1"><Icon.user />Human authority</span>
        {chain.map((c) => (<span key={c.id} className="inline-flex items-center gap-1.5"><Icon.arrow className="text-fg-subtle" /><span className={`font-mono ${c.id === m.id ? "text-fg" : ""}`}>{c.agent_id}</span></span>))}
        {kids > 0 && <span className="text-fg-subtle">· delegates to {kids}</span>}</div>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <div><div className="eyebrow mb-1 text-fg-subtle">Permitted tools</div><div className="flex flex-wrap gap-1">{m.tools.map((t) => <Chip key={t}>{t}</Chip>)}</div></div>
        <div><div className="eyebrow mb-1 text-fg-subtle">Permitted beneficiaries</div><div className="flex flex-wrap gap-1">{m.recipients.length ? m.recipients.map((r) => <Chip key={r}>{r}</Chip>) : <span className="text-xs text-fg-subtle">none</span>}</div></div></div>
      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div><div className="eyebrow text-fg-subtle">Per transaction</div><div className="text-sm font-semibold tabular-nums">{brl(m.per_tx_cents)}</div></div>
        <div><div className="eyebrow text-fg-subtle">Review above</div><div className="text-sm font-semibold tabular-nums">{brl(m.review_above_cents)}</div></div>
        <div className="col-span-2 sm:col-span-1"><div className="eyebrow text-fg-subtle">Valid until</div><div className="text-sm font-semibold tabular-nums">{new Date(m.expires_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</div></div></div>
      <BudgetBar consumed={m.consumed_cents} cap={m.cap_cents} label="Mandate budget" />
      <dl className="mt-3 border-t border-line pt-2"><KV k="Signature">{m.alg} · <Mono>{m.fingerprint}</Mono></KV></dl>
    </li>);
}
export default function Passport() {
  const { state } = useSession();
  return (
    <>
      <PageHeader eyebrow="ASPEN PASSPORT · Identity & Authority" title="PASSPORT" subtitle="Each agent holds a digital credential and signed mandates. A mandate can only be narrowed when delegated: scope, limit, budget and expiry of a child never exceed its parent." />
      {!state ? <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div> : state.agents.length === 0 ? <EmptyState title="No agents registered" /> :
        <div className="grid gap-5 lg:grid-cols-2">{state.agents.map((a) => {
          const mine = state.mandates.filter((m) => m.agent_id === a.id); const held = mine.slice(-6).reverse(); const real = a.kind === "llm";
          return (
            <Card key={a.id}>
              <div className="mb-4 flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span aria-hidden className={`grid h-11 w-11 place-items-center rounded-md border ${real ? "border-accent/40 bg-accent-soft text-accent-fg" : "border-line-strong bg-surface-3 text-fg-muted"}`}><Icon.agent /></span>
                <div><div className="eyebrow text-fg-subtle">Agent identity</div><div className="text-base font-semibold">{a.display_name}</div><Mono>{a.id}</Mono></div></div>
                <Chip tone={real ? "accent" : "neutral"}>{real ? "REAL LLM AGENT" : "DETERMINISTIC FIXTURE"}</Chip></div>
              <dl className="mb-4 rounded-md border border-line px-3 py-1.5"><KV k="Issuer">ASPEN PASSPORT</KV><KV k="Owner">Human authority (this demo session)</KV><KV k="Role">{ROLE[a.id] ?? "—"}</KV><KV k="Credential">per-agent bearer · only its hash is stored</KV><KV k="Mandates held">{mine.length}</KV></dl>
              {held.length === 0 ? <p className="text-xs text-fg-subtle">{a.id === "finance-llm" ? "Holds no authority of its own: it receives authority only through a PASSPORT delegation (Authority Flow)." : "No mandates yet. Run a demonstration to issue one."}</p> : <ul className="space-y-3">{held.map((m) => <MandateBlock key={m.id} m={m} all={state.mandates} />)}</ul>}
            </Card>); })}
        </div>}
      <div className="mt-5"><Notice>Limitation: in this prototype the human authority is the session itself and agent credentials are bearer secrets (proof-of-possession is on the FLIP 02 roadmap). Revocation is demonstrated in scenario 7 and flow 5.</Notice></div>
    </>
  );
}
