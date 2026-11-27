"use client";
import { useSession, type Mandate } from "@/ui/session";
import { BudgetBar, Card, Chip, EmptyState, Icon, KV, Mono, Notice, PageHeader, Skeleton, brl } from "@/ui/kit";

const ROLE: Record<string, string> = { "agent-a": "Fixture agent · procurement desk A", "agent-b": "Fixture agent · procurement desk B", "agent-c": "Fixture agent · procurement desk C",
  "procurement-llm": "Real LLM agent · interprets missions, requests delegation", "finance-llm": "Real LLM agent · executes delegated payments" };

function MandateRow({ m }: { m: Mandate }) {
  const expired = new Date(m.expires_at) < new Date();
  return (
    <li className="rounded-md border border-line bg-surface-2 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-medium">{m.label ?? "mandate"}</span>
        <span className="flex gap-1">{m.revoked && <Chip tone="deny">REVOKED</Chip>}{expired && <Chip tone="review">EXPIRED</Chip>}{!m.revoked && !expired && <Chip tone="allow">ACTIVE</Chip>}{m.parent_id && <Chip>delegated</Chip>}</span></div>
      <BudgetBar consumed={m.consumed_cents} cap={m.cap_cents} label="Mandate budget" />
      <dl className="mt-2"><KV k="Scope: tools">{m.tools.join(", ")}</KV><KV k="Scope: recipients">{m.recipients.join(", ")}</KV><KV k="Per-transaction limit">{brl(m.per_tx_cents)}</KV><KV k="Review above">{brl(m.review_above_cents)}</KV>
        <KV k="Expires">{new Date(m.expires_at).toLocaleString("en-GB")}</KV><KV k="Signature">{m.alg} · <Mono>{m.fingerprint}</Mono></KV></dl>
    </li>);
}
export default function Passport() {
  const { state } = useSession();
  return (
    <>
      <PageHeader title="PASSPORT" subtitle="Each agent has its own identity and holds signed mandates. A mandate can only be narrowed when delegated: scope, limit, budget and expiry of a child can never exceed its parent." />
      {!state ? <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div> : state.agents.length === 0 ? <EmptyState title="No agents registered" /> :
        <div className="grid gap-4 md:grid-cols-2">{state.agents.map((a) => {
          const held = state.mandates.filter((m) => m.agent_id === a.id).slice(-6).reverse(); const real = a.kind === "llm";
          return (
            <Card key={a.id} title="Digital agent passport" right={<Chip tone={real ? "accent" : "neutral"}>{real ? "REAL LLM AGENT" : "DETERMINISTIC FIXTURE"}</Chip>}>
              <div className="mb-3 flex items-center gap-3"><span aria-hidden className={`grid h-10 w-10 place-items-center rounded-md border ${real ? "border-accent/40 bg-accent-soft text-accent" : "border-line-strong bg-surface-3 text-fg-muted"}`}><Icon.agent /></span>
                <div><div className="font-semibold">{a.display_name}</div><Mono>{a.id}</Mono></div></div>
              <dl className="mb-3 border-y border-line py-2"><KV k="Role">{ROLE[a.id] ?? "—"}</KV><KV k="Credential">per-agent bearer · only its hash is stored</KV><KV k="Mandates held">{state.mandates.filter((m) => m.agent_id === a.id).length}</KV></dl>
              {held.length === 0 ? <p className="text-xs text-fg-subtle">{a.id === "finance-llm" ? "Receives authority only through a PASSPORT delegation (Authority Flow)." : "No mandates yet."}</p> : <ul className="space-y-2">{held.map((m) => <MandateRow key={m.id} m={m} />)}</ul>}
            </Card>); })}
        </div>}
      <div className="mt-5"><Notice>Limitation: in this prototype the human authority is the session itself and agent credentials are bearer secrets (proof-of-possession is on the FLIP 02 roadmap). Revocation is demonstrated in scenario 7 and flow 5.</Notice></div>
    </>
  );
}
