"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { useSession } from "@/ui/session";
import { useIncident } from "@/ui/incident";
import { AuthorityBar, Card, Chip, DecisionBadge, EmptyState, Figure, Figures, Mono, Notice, PageHeader, Skeleton, SourceBadge, REASON, brl, time } from "@/ui/kit";

const CONSEQ = { EXECUTED_SIMULATED: ["Executed (simulated)", "allow"], NOT_EXECUTED: ["Not executed", "deny"], PENDING_REVIEW: ["Held for human review", "review"] } as const;
const PHASE: Record<string, string> = { authority: "Authority", delegation: "Delegation", operation: "Operation", review: "Human review", revocation: "Revocation", containment: "Containment", detection: "Detection", agent: "Agent", scenario: "Test", other: "Event" };

export default function Blackbox() {
  const { t } = useT(); const { state } = useSession();
  const [agent, setAgent] = useState(""); const [decision, setDecision] = useState(""); const [kind, setKind] = useState(""); const [operation, setOperation] = useState("");
  const [upto, setUpto] = useState<number | undefined>(); const [open, setOpen] = useState<number | null>(null);
  const { data, err } = useIncident({ agent, decision, kind, operation, upto });
  const all = useIncident({}).data;                                         // unfiltered, for the scrubber
  const ids = (all?.timeline ?? []).map((e) => e.id); const pos = upto === undefined ? ids.length : ids.indexOf(upto) + 1;
  const roots = data?.snapshot.mandates.filter((m) => m.parent_id === null) ?? [];
  const sel = (id: string, label: string, v: string, set: (s: string) => void, opts: string[]) => (<><label className="sr-only" htmlFor={id}>{label}</label>
    <select id={id} value={v} onChange={(e) => set(e.target.value)} className="rounded-md border border-line-strong bg-surface-2 px-2 py-1 text-xs"><option value="">{t("{label}: all", { label })}</option>{opts.map((o) => <option key={o}>{o}</option>)}</select></>);
  return (
    <>
      <PageHeader eyebrow={t("ASPEN · BLACKBOX")} title="Incident Time Machine" subtitle={t("Rebuild what happened in this session from the events the system recorded: who held the authority, what was proposed, what was decided and what changed. Nothing here is simulated.")}
        right={data && <Chip tone={data.integrity.intact ? "allow" : "deny"}>{data.integrity.intact ? t("Evidence chain intact") : t("Chain altered at event #{n}", { n: data.integrity.first_broken_event ?? "" })}</Chip>} />
      {err && <div className="mb-4"><Notice tone="review">{t(err)}</Notice></div>}
      {!data || !state ? <Skeleton className="h-64" /> : data.total_events === 0 ? <EmptyState title={t("Nothing to reconstruct yet")} hint={t("Run a demonstration or the Agent Crash Test from the Command Center. Every decision becomes an event you can inspect here.")} /> : (<>
        <Figures cols={5}>
          <Figure label={t("Events recorded")} value={data.total_events} hint={data.snapshot.as_of_event ? t("as of #{n}", { n: data.snapshot.as_of_event }) : t("whole session")} />
          <Figure label={t("Allowed")} value={data.summary.allow} tone="allow" />
          <Figure label={t("Denied")} value={data.summary.deny} tone="deny" hint={t("{amount} attempted", { amount: brl(data.summary.denied_attempted_cents) })} />
          <Figure label={t("Held for review")} value={data.summary.review} tone="review" />
          <Figure label={t("Executed (simulated)")} value={brl(data.snapshot.executed_cents)} hint={t("{n} execution(s)", { n: data.snapshot.executions })} />
        </Figures>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
          <Card title={t("Timeline")} right={<div className="flex flex-wrap items-center gap-2">
            {sel("fa", t("Agent"), agent, setAgent, data.facets.agents)}{sel("fd", t("Decision"), decision, setDecision, data.facets.decisions)}{sel("fk", t("Kind"), kind, setKind, data.facets.kinds)}{sel("fo", t("Operation"), operation, setOperation, data.facets.operations)}</div>}>
            <div className="mb-4 rounded-md border border-line bg-surface-2 p-3"><label htmlFor="tm" className="eyebrow text-fg-muted">{t("Time machine")}</label>
              <input id="tm" type="range" min={0} max={ids.length} value={pos} onChange={(e) => { const p = Number(e.target.value); setUpto(p >= ids.length ? undefined : p === 0 ? 0 : ids[p - 1]); }} className="mt-2 h-6 w-full cursor-pointer accent-[var(--color-accent)]" aria-valuetext={upto === undefined ? t("now") : t("after event {n}", { n: upto })} />
              <div className="mt-1 flex justify-between text-[11px] text-fg-subtle"><span>{t("before anything")}</span><span>{upto === undefined ? t("now (all events)") : t("after event #{n}", { n: upto })}</span></div></div>
            {data.timeline.length === 0 ? <EmptyState title={t("No events match these filters")} hint={t("Clear a filter or move the time machine forward.")} /> : (
              <ol className="relative space-y-2 border-l border-line pl-4">{data.timeline.map((e) => { const c = e.consequence ? CONSEQ[e.consequence] : null; const isOpen = open === e.id;
                return (<li key={e.id} className="relative"><span aria-hidden className={`absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full border border-canvas ${e.decision === "DENY" ? "bg-deny" : e.decision === "ALLOW" ? "bg-allow" : e.decision === "REVIEW" ? "bg-review" : "bg-fg-subtle"}`} />
                  <button type="button" onClick={() => setOpen(isOpen ? null : e.id)} aria-expanded={isOpen} className="w-full rounded-md border border-line bg-surface-1 p-3 text-left transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
                    <div className="flex flex-wrap items-center gap-2 text-xs"><span className="tabular-nums text-fg-subtle">#{e.id} · {time(e.ts)}</span><Chip tone={e.phase === "containment" || e.phase === "revocation" ? "review" : "neutral"}>{t(PHASE[e.phase] ?? "")}</Chip>
                      {e.agent_id && <span className="font-mono text-fg-muted">{e.agent_id}</span>}{e.decision && <DecisionBadge decision={e.decision} size="sm" />}<SourceBadge source={e.source} short />
                      {c && <Chip tone={c[1]}>{t(c[0])}</Chip>}</div>
                    <div className="mt-1.5 text-sm text-fg-muted">{e.operation ? `${e.operation.tool ?? t("operation")} · ${brl(e.operation.amount_cents)} → ${e.operation.recipient_id ?? "?"}` : (e.summary ?? e.kind).split(" ‖ ")[0]}{e.reason_code && <span className="text-fg-subtle"> · {t(REASON[e.reason_code]?.label ?? e.reason_code)}</span>}</div>
                  </button>
                  {isOpen && <div className="mt-1 space-y-2 rounded-md border border-line bg-surface-2 p-3 text-xs text-fg-muted">
                    {e.chain.length > 0 && <div><div className="eyebrow text-fg-subtle">{t("Chain of authority (human → agent)")}</div><div className="mt-1 flex flex-wrap items-center gap-1.5"><Chip>{t("Human authority")}</Chip>{e.chain.map((c) => <span key={c.id} className="inline-flex items-center gap-1.5">→ <Chip tone="accent">{c.agent_id}</Chip></span>)}</div></div>}
                    {e.reason_code && REASON[e.reason_code] && <div><span className="text-fg-subtle">{t("Rule")}: </span>{t(REASON[e.reason_code].rule)}</div>}
                    {e.summary && <div><span className="text-fg-subtle">{t("Recorded")}: </span>{e.summary.split(" ‖ ")[0]}</div>}
                    <div><span className="text-fg-subtle">{t("Event hash")} </span><Mono>{e.hash.slice(0, 16)}…</Mono><span className="text-fg-subtle"> · {t("prev")} </span><Mono>{e.prev_hash.slice(0, 12)}…</Mono></div></div>}
                </li>); })}</ol>)}
          </Card>

          <div className="space-y-5">
            <Card title={data.snapshot.as_of_event ? t("Authority after event #{n}", { n: data.snapshot.as_of_event }) : t("Authority now")}>
              {roots.map((r) => (<div key={r.id} className="mb-3 last:mb-0"><div className="mb-1.5 flex items-center justify-between text-xs"><span className="text-fg-muted"><span className="font-mono">{r.agent_id}</span>{r.label && <span className="text-fg-subtle"> · {r.label}</span>}</span>{r.revoked && <Chip tone="deny">{t("revoked")}</Chip>}</div><AuthorityBar granted={r.cap_cents} used={r.used_cents} />
                <ul className="mt-2 space-y-1 text-[11px] text-fg-subtle">{data.snapshot.mandates.filter((m) => m.parent_id === r.id).map((m) => <li key={m.id} className="flex justify-between"><span className="font-mono">{m.agent_id}</span><span>{m.revoked ? (m.revoked_event_id ? t("revoked (event #{n})", { n: m.revoked_event_id }) : t("revoked (no event recorded)")) : t("{amount} used", { amount: brl(m.used_cents) })}</span></li>)}</ul></div>))}
              {data.snapshot.db_consumed_consistent !== null && <p className="mt-3 text-[11px] text-fg-subtle">{data.snapshot.db_consumed_consistent ? t("Used-authority figures recomputed from executions match the ledger counters.") : t("Used-authority figures recomputed from executions DO NOT match the ledger counters.")}</p>}
            </Card>
            <Card title={t("Agents involved")}><ul className="space-y-1.5 text-xs">{data.summary.agents.map((a) => <li key={a.agent_id} className="flex items-center justify-between"><button type="button" className="inline-block py-1 font-mono text-fg-muted underline-offset-2 hover:underline" onClick={() => setAgent(agent === a.agent_id ? "" : a.agent_id)}>{a.agent_id}</button><span className="text-fg-subtle">{t("{events} events · {denied} denied", { events: a.events, denied: a.deny })}</span></li>)}</ul></Card>
            <Card title={t("What this evidence can and cannot show")}><ul className="list-disc space-y-1.5 pl-4 text-xs text-fg-muted">{data.limitations.map((l) => <li key={l}>{t(l)}</li>)}</ul></Card>
          </div>
        </div></>)}
    </>
  );
}
