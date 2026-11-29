"use client";
import { useState } from "react";
import { useImmune, type QResult } from "@/ui/immune";
import { ContainmentMap } from "@/ui/containment";
import { classify } from "@/ui/errors";
import { Button, Card, Chip, EmptyState, Figure, Figures, Notice, PageHeader, Skeleton, REASON } from "@/ui/kit";

const STATUS = { open: ["Open · awaiting a human decision", "review"], contained: ["Quarantine recorded", "allow"], after_containment: ["Attempt after containment", "deny"] } as const;

export default function Immune() {
  const { data, err, busy, contain } = useImmune();
  const [armed, setArmed] = useState<string | null>(null); const [last, setLast] = useState<{ agent: string; r: QResult } | null>(null);
  const act = async (agent: string, alert_id?: string, include_shared?: boolean) => { const r = await contain(agent, { alert_id, include_shared }); setArmed(null); if (r) setLast({ agent, r }); };
  const contained = data?.posture.filter((p) => p.containment) ?? [];
  const msg = (l: { agent: string; r: QResult }) => {
    const r = l.r;
    if (r.http === 200) return r.already_contained ? `${l.agent} was already contained; nothing changed.`
      : `${l.agent}: revoked ${r.revoked?.reduce((s, x) => s + x.cascade, 0)} mandate(s); recorded as event${(r.evidence?.event_ids.length ?? 0) > 1 ? "s" : ""} ${r.evidence?.event_ids.map((i) => "#" + i).join(", ")}.${r.skipped_shared?.length ? ` Shared authority left untouched: ${r.skipped_shared.map((s) => s.label ?? s.id.slice(0, 8)).join(", ")}.` : ""}${r.collateral_agents?.length ? ` Collateral (confirmed): ${r.collateral_agents.join(", ")}.` : ""}`;
    if (r.error === "SHARED_AUTHORITY_REQUIRES_CONFIRMATION") return `${l.agent} holds authority shared with other agents (${r.skipped_shared?.flatMap((s) => s.shared_with).join(", ")}). Revoking it would stop them too, so nothing was changed.`;
    const p = classify(r.http, { error: r.error, message: r.message }); return `${p.title}. ${p.message}`;
  };
  return (
    <>
      <PageHeader eyebrow="ASPEN · IMMUNE" title="Detection & Containment" subtitle="Fixed, visible rules read the events SENTINEL recorded. When a pattern appears, a human decides whether to quarantine the agent. IMMUNE decides what to contain, PASSPORT revokes the mandates, SENTINEL then refuses the agent's next request, and BLACKBOX records it." />
      {err && <div className="mb-4"><Notice tone="review">{err}</Notice></div>}
      {!data ? <Skeleton className="h-64" /> : (<>
        <Figures cols={4}>
          <Figure label="Policy violations" value={data.counts.violations} hint="refusals that break policy" />
          <Figure label="Alerts" value={data.counts.alerts} tone={data.counts.alerts ? "review" : undefined} hint={`${data.counts.open_alerts} open`} />
          <Figure label="Quarantines" value={data.counts.quarantines} tone={data.counts.quarantines ? "allow" : undefined} hint="recorded in BLACKBOX" />
          <Figure label="Window" value={`${data.window_minutes} min`} hint="per agent, per rule" />
        </Figures>
        {last && <div className="mt-4" role="status"><Notice tone={last.r.http === 200 ? "neutral" : "review"}>{msg(last)}</Notice></div>}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            <Card title="Alerts">
              {data.alerts.length === 0 ? <EmptyState title="No alerts" hint="Nothing in this session matches a rule. Run the Agent Crash Test or the integrated demonstration to generate real events; refused-but-ordinary requests (such as an exhausted budget) never raise alerts." /> : (
                <ul className="space-y-3">{data.alerts.map((a) => { const s = STATUS[a.status]; return (
                  <li key={a.id} className="rounded-md border border-line bg-surface-1 p-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs"><Chip tone={a.severity === "high" ? "deny" : "review"}>{a.severity}</Chip><Chip>{a.rule}</Chip><span className="font-mono text-fg-muted">{a.agent_id}</span><Chip tone={s[1]}>{s[0]}</Chip></div>
                    <div className="mt-1.5 text-sm font-medium">{a.title}</div>
                    <div className="mt-1 text-xs text-fg-muted">Evidence: events {a.evidence.map((i) => `#${i}`).join(", ")} · {a.reasons.map((r) => REASON[r]?.label ?? r).join(" · ")}</div>
                    {a.status === "open" && (armed === a.id ? (
                      <div className="mt-3 rounded-md border border-review/40 bg-review-soft p-3 text-xs text-review"><p>Quarantine <b>{a.agent_id}</b>? This revokes the mandates it holds in this session (and what was delegated from them). It does not disable the agent&apos;s credential or anything outside ASPEN. A signal is not proof of intent.</p>
                        <div className="mt-2 flex gap-2"><Button variant="reject" busy={busy} onClick={() => act(a.agent_id, a.id)}>Confirm quarantine</Button><Button variant="ghost" onClick={() => setArmed(null)}>Cancel</Button></div></div>
                    ) : <div className="mt-3"><Button variant="secondary" onClick={() => setArmed(a.id)}>Review &amp; quarantine…</Button></div>)}
                  </li>); })}</ul>)}
            </Card>
            {contained.map((p) => <ContainmentMap key={p.agent_id} agent={p.agent_id} />)}
          </div>
          <div className="space-y-5">
            <Card title="Agents"><ul className="space-y-3">{data.posture.map((p) => (
              <li key={p.agent_id} className="text-xs"><div className="flex items-center justify-between gap-2"><span className="font-mono text-fg-muted">{p.agent_id}</span>
                {p.containment?.status === "complete" ? <Chip tone="allow">quarantined</Chip> : p.containment?.status === "partial" ? <Chip tone="review">partial: shared authority left active</Chip> : p.violations > 0 ? <Chip tone="review">{p.violations} violation(s)</Chip> : <Chip>clear</Chip>}</div>
                <div className="mt-0.5 text-fg-subtle">{p.mandates.length} mandate(s): {p.active_mandates} active · {p.mandates.filter((m) => m.revoked).length} revoked{p.mandates.some((m) => m.shared) ? " · holds shared authority" : ""}</div>
                {p.containment && p.issued_after_containment > 0 && <div className="mt-0.5 text-fg-subtle">{p.issued_after_containment} active mandate(s) were issued after the containment (they do not change its classification).</div>}
                {p.active_mandates > 0 && p.containment?.status !== "complete" || (p.containment && p.issued_after_containment > 0) ? (armed === "p:" + p.agent_id ? (
                  <div className="mt-2 rounded-md border border-review/40 bg-review-soft p-2 text-review"><p>Manual quarantine of <b>{p.agent_id}</b> (no alert required).</p><div className="mt-2 flex gap-2"><Button variant="reject" busy={busy} onClick={() => act(p.agent_id)}>Confirm</Button><Button variant="ghost" onClick={() => setArmed(null)}>Cancel</Button></div></div>
                ) : <button type="button" className="mt-0.5 inline-block py-2 text-fg-muted underline underline-offset-2 hover:text-fg" onClick={() => setArmed("p:" + p.agent_id)}>Quarantine…</button>) : null}
                {last?.agent === p.agent_id && last.r.error === "SHARED_AUTHORITY_REQUIRES_CONFIRMATION" && <div className="mt-2"><Button variant="reject" busy={busy} onClick={() => act(p.agent_id, undefined, true)}>Also revoke shared authority (stops {last.r.skipped_shared?.flatMap((s) => s.shared_with).join(", ")})</Button></div>}</li>))}</ul></Card>
            <Card title="Rules (fixed, public)"><ul className="space-y-2 text-xs text-fg-muted">{data.rules.map((r) => <li key={r.id}><b className="text-fg">{r.id}</b> · {r.description}</li>)}</ul></Card>
            <Card title="Limits of this detection"><ul className="list-disc space-y-1.5 pl-4 text-xs text-fg-muted">{data.notes.map((n) => <li key={n}>{n}</li>)}</ul></Card>
          </div>
        </div></>)}
    </>
  );
}

