"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "./session";
import { Chip, DecisionBadge, REASON, brl } from "./kit";
import type { Incident } from "./incident";

type Snap = Incident["snapshot"]["mandates"][number];

/**
 * Digital Quarantine, made visible. Two real snapshots of the SAME session taken from BLACKBOX's reconstruction: just BEFORE the quarantine event and NOW.
 * Nothing is simulated: the "after" pane exists only once a quarantine event has been persisted, and every node's state is read from the mandates as the
 * backend reports them. Shared authority that was NOT revoked is drawn as such (partial containment). It never claims anything about capabilities outside ASPEN.
 */
export function ContainmentMap({ agent, compact = false }: { agent: string; compact?: boolean }) {
  const { run, state } = useSession();
  const [now, setNow] = useState<Incident | null>(null); const [before, setBefore] = useState<Incident | null>(null);
  const n = state?.events.length ?? 0;
  useEffect(() => {
    if (!run) return; let dead = false;
    (async () => {
      const r = await fetch(`/api/v1/sessions/${run}/incident`); if (!r.ok) return; const j = (await r.json()) as Incident;
      const q = j.timeline.find((e) => e.kind === "quarantine" && e.agent_id === agent);
      let b: Incident | null = null;
      if (q) { const rb = await fetch(`/api/v1/sessions/${run}/incident?upto=${q.id - 1}`); if (rb.ok) b = await rb.json(); }
      if (!dead) { setNow(j); setBefore(b); }
    })().catch(() => {});
    return () => { dead = true; };
  }, [run, n, agent]);
  if (!now) return null;
  const q = now.timeline.find((e) => e.kind === "quarantine" && e.agent_id === agent);
  if (!q || !before) return (
    <div className="rounded-lg border border-dashed border-line-strong p-4 text-sm text-fg-muted">No quarantine has been recorded for <span className="font-mono">{agent}</span> in this session. When a human confirms one, this view shows the authority before and after, from the recorded state.</div>);

  const mine = (ms: Snap[]) => ms.filter((m) => m.agent_id === agent).map((m) => m.id);
  const rootsFor = (ms: Snap[]) => { const byId = new Map(ms.map((m) => [m.id, m])); const roots = new Set<string>();
    for (const id of mine(ms)) { let c = byId.get(id); while (c?.parent_id) c = byId.get(c.parent_id); if (c) roots.add(c.id); } return ms.filter((m) => roots.has(m.id)); };
  const quarantinedIds = new Set(now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent).map((e) => e.mandate_id));
  const afterAttempts = now.timeline.filter((e) => e.id > q.id && e.agent_id === agent && e.kind === "action");
  const under = (ms: Snap[], root: string) => { const out = new Set([root]); let g = true; while (g) { g = false; for (const m of ms) if (m.parent_id && out.has(m.parent_id) && !out.has(m.id)) { out.add(m.id); g = true; } } return out; };
  const treeIds = new Set(rootsFor(now.snapshot.mandates).flatMap((r) => Array.from(under(now.snapshot.mandates, r.id))));
  const unrelated = Array.from(new Set(now.snapshot.mandates.filter((m) => treeIds.has(m.id) && m.agent_id !== agent && !m.revoked).map((m) => m.agent_id)));

  const Tree = ({ ms, phase, root }: { ms: Snap[]; phase: "before" | "after"; root: Snap }) => {
    const kids = (id: string) => ms.filter((m) => m.parent_id === id);
    const node = (m: Snap, depth: number): React.ReactNode => {
      const isMine = m.agent_id === agent; const wasHit = quarantinedIds.has(m.id) || (phase === "after" && m.revoked && isMine);
      const kind = m.revoked ? "revoked" : isMine && phase === "after" ? "kept" : isMine ? "suspect" : "active";
      const border = kind === "revoked" ? "border-deny/60 bg-deny-soft" : kind === "kept" ? "border-review/60 bg-review-soft" : kind === "suspect" ? "border-accent/60 bg-accent-soft" : "border-line bg-surface-2";
      return (<li key={m.id} className="relative">
        <div className={`rounded-md border px-2.5 py-1.5 text-xs ${border}`} data-state={kind} data-agent={m.agent_id}>
          <div className="flex flex-wrap items-center gap-1.5"><span className={`font-mono ${kind === "revoked" ? "line-through decoration-deny" : ""}`}>{m.agent_id}</span>
            {kind === "revoked" && <Chip tone="deny">revoked{m.revoked_event_id ? ` · #${m.revoked_event_id}` : ""}</Chip>}
            {kind === "kept" && <Chip tone="review">not revoked · shared authority</Chip>}
            {kind === "suspect" && <Chip tone="accent">under review</Chip>}
            {kind === "active" && <Chip tone="allow">active</Chip>}
            {wasHit && phase === "after" && kind === "revoked" && <span className="text-fg-subtle">cut by the quarantine</span>}</div>
          <div className="mt-0.5 text-fg-subtle">{m.label ?? "mandate"} · {brl(m.used_cents)} used of {brl(m.cap_cents)}</div></div>
        {kids(m.id).length > 0 && <ul className="ml-3 mt-1.5 space-y-1.5 border-l border-line-strong pl-3">{kids(m.id).map((k) => node(k, depth + 1))}</ul>}
      </li>);
    };
    return <ul className="space-y-1.5">{node(root, 0)}</ul>;
  };
  const pane = (title: string, sub: string, ms: Snap[], phase: "before" | "after") => (
    <div className={phase === "after" ? "reveal" : ""} key={phase + q.id}>
      <div className="mb-2"><div className="eyebrow text-fg-muted">{title}</div><div className="text-[11px] text-fg-subtle">{sub}</div></div>
      <div className="space-y-3"><div className="flex items-center gap-2 text-xs text-fg-muted"><Chip>Human authority</Chip><span aria-hidden>↓</span></div>
        {rootsFor(ms).map((r) => <Tree key={r.id} ms={ms} phase={phase} root={r} />)}</div>
    </div>);
  const partial = now.snapshot.mandates.some((m) => m.agent_id === agent && !m.revoked && before.snapshot.mandates.some((b) => b.id === m.id));
  return (
    <div className="rounded-lg border border-line bg-surface-1 p-4" aria-label={`Digital Quarantine of ${agent}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="font-medium">Digital Quarantine · <span className="font-mono">{agent}</span></h3>
        <Chip tone={partial ? "review" : "allow"}>{partial ? "partial: shared authority left active" : "complete for the authority it held"}</Chip>
        <span className="text-xs text-fg-subtle">recorded as event{now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent).length > 1 ? "s" : ""} {now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent).map((e) => `#${e.id}`).join(", ")}</span></div>
      <div className={`grid gap-6 ${compact ? "" : "md:grid-cols-2"}`}>
        {pane("Before", `as of event #${q.id - 1}`, before.snapshot.mandates, "before")}
        {pane("After", `now, event #${now.snapshot.as_of_event ?? now.timeline[now.timeline.length - 1]?.id ?? q.id}`, now.snapshot.mandates, "after")}
      </div>
      <div className="mt-4 grid gap-3 border-t border-line pt-3 text-xs md:grid-cols-2">
        <div><div className="eyebrow text-fg-subtle">Next attempt by {agent}</div>
          {afterAttempts.length === 0 ? <p className="mt-1 text-fg-muted">No attempt since the quarantine yet.</p> :
            <ul className="mt-1 space-y-1">{afterAttempts.slice(0, 3).map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2"><span className="tabular-nums text-fg-subtle">#{e.id}</span>{e.decision && <DecisionBadge decision={e.decision} size="sm" />}<span className="text-fg-muted">{REASON[e.reason_code ?? ""]?.label ?? e.reason_code}</span><span className="text-fg-subtle">· {e.consequence === "NOT_EXECUTED" ? "not executed" : e.consequence === "EXECUTED_SIMULATED" ? "executed (simulated)" : ""}</span></li>)}</ul>}</div>
        <div><div className="eyebrow text-fg-subtle">Unrelated agents</div>
          <p className="mt-1 text-fg-muted">{unrelated.length ? <>Still holding active authority: {unrelated.map((a) => <span key={a} className="mr-1.5 font-mono">{a}</span>)}</> : "None share this authority tree."}</p></div>
      </div>
      <p className="mt-3 text-[11px] text-fg-subtle">Scope: revokes the mandates the agent held in this session. It does not rotate or disable its credential or anything outside ASPEN. <Link href="/blackbox" className="text-accent-fg underline underline-offset-2">Reconstruct in BLACKBOX →</Link></p>
    </div>);
}
