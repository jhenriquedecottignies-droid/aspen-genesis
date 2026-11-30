"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { useSession } from "@/ui/session";
import { useIncident } from "@/ui/incident";
import { AuthorityBar, DecisionBadge, EmptyState, Mono, Notice, Skeleton, SourceBadge, REASON, brl, time } from "@/ui/kit";
import { Callout, Disclosure, Drawer, Hero, Metric, MetricRow, Pill, Section, type Tone } from "@/ui/ds";

const CONSEQ: Record<string, [string, Tone]> = { EXECUTED_SIMULATED: ["Executed (simulated)", "allow"], NOT_EXECUTED: ["Not executed", "deny"], PENDING_REVIEW: ["Held for human review", "review"] };
const PHASE: Record<string, string> = { authority: "Authority", delegation: "Delegation", operation: "Operation", review: "Human review", revocation: "Revocation", containment: "Containment", detection: "Detection", agent: "Agent", scenario: "Test", other: "Event" };

export default function Blackbox() {
  const { t } = useT(); const { state } = useSession();
  const [agent, setAgent] = useState(""); const [decision, setDecision] = useState(""); const [kind, setKind] = useState(""); const [operation, setOperation] = useState("");
  const [upto, setUpto] = useState<number | undefined>(); const [open, setOpen] = useState<number | null>(null);
  const { data, err } = useIncident({ agent, decision, kind, operation, upto });
  const all = useIncident({}).data;                                         // unfiltered, for the scrubber
  const ids = (all?.timeline ?? []).map((e) => e.id); const pos = upto === undefined ? ids.length : ids.indexOf(upto) + 1;
  const roots = data?.snapshot.mandates.filter((m) => m.parent_id === null) ?? [];
  const ready = !!data && !!state;                                         // evidence is shown as checked only together with the data it describes
  const selected = data?.timeline.find((e) => e.id === open) ?? null;
  const sel = (id: string, label: string, v: string, set: (s: string) => void, opts: string[]) => (<><label className="sr-only" htmlFor={id}>{label}</label>
    <select id={id} value={v} onChange={(e) => set(e.target.value)} className="min-h-[32px] rounded-md border border-line-strong bg-surface-2 px-2 py-1 text-sm">
      <option value="">{t("{label}: all", { label })}</option>{opts.map((o) => <option key={o}>{o}</option>)}</select></>);
  return (
    <>
      <Hero eyebrow={t("ASPEN · BLACKBOX")} title="Incident Time Machine" question={t("What happened, why, and what was the consequence?")}
        right={ready && data.total_events > 0 ? <Pill tone={data.integrity.intact ? "allow" : "deny"}>{data.integrity.intact ? t("Evidence chain intact") : t("Chain altered at event #{n}", { n: data.integrity.first_broken_event ?? "" })}</Pill> : undefined} />
      {err && <div className="mb-6"><Notice tone="review">{t(err)}</Notice></div>}
      {!ready ? <Skeleton className="h-64" /> : data.total_events === 0 ? <EmptyState title={t("Nothing to reconstruct yet")} hint={t("Run a demonstration or the Agent Crash Test from the Command Center. Every decision becomes an event you can inspect here.")} /> : (<>
        {!data.integrity.intact && <div className="mb-6"><Callout tone="deny" title={t("The recorded trail shows alteration. Treat what follows as unreliable.")} /></div>}
        <Section>
          <MetricRow cols={4}>
            <Metric label={t("Events recorded")} value={data.total_events} hint={data.snapshot.as_of_event ? t("as of #{n}", { n: data.snapshot.as_of_event }) : t("whole session")} />
            <Metric label={t("Allowed")} value={data.summary.allow} tone={data.summary.allow ? "allow" : "neutral"} />
            <Metric label={t("Denied")} value={data.summary.deny} tone={data.summary.deny ? "deny" : "neutral"} hint={t("{amount} attempted", { amount: brl(data.summary.denied_attempted_cents) })} />
            <Metric label={t("Held for review")} value={data.summary.review} tone={data.summary.review ? "review" : "neutral"} />
          </MetricRow>
        </Section>

        <Section title={t("Timeline")} hint={t("Select an event to inspect its technical record.")}>
          <div className="mb-5 space-y-3">
            {all && <div><label htmlFor="tm" className="text-xs font-medium text-fg-subtle">{t("Time machine")}</label>
              <input id="tm" type="range" min={0} max={ids.length} value={pos} onChange={(e) => { const p = Number(e.target.value); setUpto(p >= ids.length ? undefined : p === 0 ? 0 : ids[p - 1]); }} className="mt-1 h-6 w-full cursor-pointer accent-[var(--color-accent)]" aria-valuetext={upto === undefined ? t("now") : t("after event {n}", { n: upto })} />
              <div className="flex justify-between text-xs text-fg-subtle"><span>{t("before anything")}</span><span>{upto === undefined ? t("now (all events)") : t("after event #{n}", { n: upto })}</span></div></div>}
            <div className="flex flex-wrap items-center gap-2">{sel("fa", t("Agent"), agent, setAgent, data.facets.agents)}{sel("fd", t("Decision"), decision, setDecision, data.facets.decisions)}{sel("fk", t("Kind"), kind, setKind, data.facets.kinds)}{sel("fo", t("Operation"), operation, setOperation, data.facets.operations)}</div>
          </div>
          {data.timeline.length === 0 ? <EmptyState title={t("No events match these filters")} hint={t("Clear a filter or move the time machine forward.")} /> : (
            <ol className="relative border-l border-line-strong pl-5">{data.timeline.map((e) => { const c = e.consequence ? CONSEQ[e.consequence] : null; const reason = e.reason_code ? t(REASON[e.reason_code]?.label ?? e.reason_code) : null;
              const who = e.agent_id ?? t("An agent");
              const head = e.operation ? t("{agent} proposed {amount} to {to}", { agent: who, amount: brl(e.operation.amount_cents), to: e.operation.recipient_id ?? "?" }) : (e.summary ?? e.kind).split(" ‖ ")[0];
              return (<li key={e.id} className="relative pb-1"><span aria-hidden className={`absolute -left-[26px] top-4 h-2.5 w-2.5 rounded-full border-2 border-canvas ${e.decision === "DENY" ? "bg-deny" : e.decision === "ALLOW" ? "bg-allow" : e.decision === "REVIEW" ? "bg-review" : e.phase === "containment" || e.phase === "revocation" ? "bg-review" : "bg-fg-subtle"}`} />
                <button type="button" onClick={() => setOpen(e.id)} className="block w-full rounded-lg px-3 py-3 text-left transition hover:bg-surface-1 focus-visible:outline-2 focus-visible:outline-accent">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle"><span className="tabular-nums">#{e.id} · {time(e.ts)}</span><span>{t(PHASE[e.phase] ?? "Event")}</span>{e.decision && <DecisionBadge decision={e.decision} size="sm" />}{c && <Pill tone={c[1]}>{t(c[0])}</Pill>}</div>
                  <div className="mt-1 text-[15px] text-fg">{head}</div>
                  {reason && <div className="mt-0.5 text-sm text-fg-muted">{reason}</div>}
                  {e.chain.length > 0 && <div className="mt-0.5 text-xs text-fg-subtle">{t("Authority")}: {t("Human authority")} → {e.chain.map((x) => x.agent_id).join(" → ")}</div>}
                </button></li>); })}</ol>)}
        </Section>

        <Section title={data.snapshot.as_of_event ? t("Authority after event #{n}", { n: data.snapshot.as_of_event }) : t("Authority now")}
          hint={data.snapshot.as_of_event ? t("Historical state at that point in the timeline. The current state may differ.") : t("Current state of the session.")}>
          <div className="space-y-5">{roots.map((r) => (<div key={r.id}><div className="mb-1.5 flex items-center justify-between gap-2 text-sm"><span className="text-fg-muted"><span className="font-mono">{r.agent_id}</span>{r.label && <span className="text-fg-subtle"> · {r.label}</span>}</span>{r.revoked && <Pill tone="deny">{t("revoked")}</Pill>}</div><AuthorityBar granted={r.cap_cents} used={r.used_cents} />
            <ul className="mt-2 space-y-1 text-xs text-fg-subtle">{data.snapshot.mandates.filter((m) => m.parent_id === r.id).map((m) => <li key={m.id} className="flex justify-between gap-3"><span className="font-mono">{m.agent_id}</span><span>{m.revoked ? (m.revoked_event_id ? t("revoked (event #{n})", { n: m.revoked_event_id }) : t("revoked (no event recorded)")) : t("{amount} used", { amount: brl(m.used_cents) })}</span></li>)}</ul></div>))}</div>
          <p className="mt-4 text-sm text-fg-muted">{t("Executed (simulated)")}: <span className="tabular-nums text-fg">{brl(data.snapshot.executed_cents)}</span> · {t("{n} execution(s)", { n: data.snapshot.executions })}</p>
          {data.snapshot.db_consumed_consistent !== null && <p className="mt-2 text-xs text-fg-subtle">{data.snapshot.db_consumed_consistent ? t("Used-authority figures recomputed from executions match the ledger counters.") : t("Used-authority figures recomputed from executions DO NOT match the ledger counters.")}</p>}
        </Section>

        <Section>
          <Disclosure summary={t("Agents, chain verification and limits of this evidence")}>
            <div className="space-y-5 text-sm">
              <div><div className="eyebrow text-fg-subtle">{t("Agents involved")}</div><ul className="mt-2 space-y-1">{data.summary.agents.map((a) => <li key={a.agent_id} className="flex items-center justify-between gap-3"><button type="button" className="inline-block min-h-[28px] py-1 font-mono text-fg-muted underline-offset-2 hover:underline" onClick={() => setAgent(agent === a.agent_id ? "" : a.agent_id)}>{a.agent_id}</button><span className="text-fg-subtle">{t("{events} events · {denied} denied", { events: a.events, denied: a.deny })}</span></li>)}</ul></div>
              <div><div className="eyebrow text-fg-subtle">{t("Chain verification")}</div><p className="mt-2 text-fg-muted">{data.integrity.intact ? t("No alteration was detected in the recorded events when this page loaded.") : t("Chain altered at event #{n}", { n: data.integrity.first_broken_event ?? "" })}</p><p className="mt-1 text-xs text-fg-subtle">{data.integrity.method}</p></div>
              <div><div className="eyebrow text-fg-subtle">{t("What this evidence can and cannot show")}</div><ul className="mt-2 list-disc space-y-1.5 pl-4 text-fg-muted">{data.limitations.map((l) => <li key={l}>{t(l)}</li>)}</ul></div>
            </div>
          </Disclosure>
        </Section>
      </>)}

      <Drawer open={!!selected} onClose={() => setOpen(null)} title={selected ? `#${selected.id} · ${t(PHASE[selected.phase] ?? "Event")}` : ""} subtitle={selected ? time(selected.ts) : undefined}>
        {selected && <div className="space-y-5 text-sm text-fg-muted">
          <div className="flex flex-wrap items-center gap-2">{selected.decision && <DecisionBadge decision={selected.decision} />}<SourceBadge source={selected.source} />{selected.consequence && <Pill tone={CONSEQ[selected.consequence][1]}>{t(CONSEQ[selected.consequence][0])}</Pill>}</div>
          {selected.chain.length > 0 && <div><div className="eyebrow text-fg-subtle">{t("Chain of authority (human → agent)")}</div><div className="mt-1">{t("Human authority")}{selected.chain.map((c) => <span key={c.id}> → <span className="font-mono text-fg">{c.agent_id}</span></span>)}</div></div>}
          {selected.reason_code && REASON[selected.reason_code] && <div><span className="text-fg-subtle">{t("Rule")}: </span>{t(REASON[selected.reason_code].rule)} <span className="font-mono text-xs text-fg-subtle">({selected.reason_code})</span></div>}
          {selected.operation && <div><span className="text-fg-subtle">{t("Operation")}: </span>{selected.operation.tool ?? t("operation")} · {brl(selected.operation.amount_cents)} → {selected.operation.recipient_id ?? "?"}{selected.operation.reference && <span className="text-fg-subtle"> · {selected.operation.reference}</span>}</div>}
          <div><div className="eyebrow text-fg-subtle">{t("Recorded")}</div><pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface-2 p-3 font-mono text-xs text-fg-muted">{selected.summary ?? selected.kind}</pre></div>
          <dl className="space-y-2 text-xs">
            <div><dt className="text-fg-subtle">{t("Event hash")}</dt><dd><Mono>{selected.hash}</Mono></dd></div>
            <div><dt className="text-fg-subtle">{t("prev")}</dt><dd><Mono>{selected.prev_hash}</Mono></dd></div>
            {selected.agent_id && <div><dt className="text-fg-subtle">{t("Agent")}</dt><dd className="font-mono">{selected.agent_id}</dd></div>}
            {selected.mandate_id && <div><dt className="text-fg-subtle">{t("Mandate")}</dt><dd><Mono>{selected.mandate_id}</Mono></dd></div>}
            {selected.action_id && <div><dt className="text-fg-subtle">{t("Action")}</dt><dd><Mono>{selected.action_id}</Mono></dd></div>}
            <div><dt className="text-fg-subtle">{t("Kind")}</dt><dd className="font-mono">{selected.kind}</dd></div>
          </dl>
        </div>}
      </Drawer>
    </>
  );
}
