"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Fragment } from "react";
import { useT } from "@/i18n";
import { useSession } from "./session";
import { Chip, DecisionBadge, REASON, brl } from "./kit";
import type { Incident } from "./incident";

const fill = (s: string, m: Record<string, React.ReactNode>) => s.split(/(\{\w+\})/).map((p, i) => { const k = p.slice(1, -1); return p.startsWith("{") && k in m ? <Fragment key={i}>{m[k]}</Fragment> : p; });
type Snap = Incident["snapshot"]["mandates"][number];

/**
 * Digital Quarantine, made visible. Two real snapshots of the SAME session taken from BLACKBOX's reconstruction: just BEFORE the quarantine event and NOW.
 * Nothing is simulated: the "after" pane exists only once a quarantine event has been persisted, and every node's state is read from the mandates as the
 * backend reports them. Shared authority that was NOT revoked is drawn as such (partial containment). It never claims anything about capabilities outside ASPEN.
 */
export function ContainmentMap({ agent, compact = false }: { agent: string; compact?: boolean }) {
  const { t } = useT();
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
    <div className="rounded-lg border border-dashed border-line-strong p-4 text-sm text-fg-muted">{fill(t("No quarantine has been recorded for {agent} in this session. When a human confirms one, this view shows the authority before and after, from the recorded state."), { agent: <span className="font-mono">{agent}</span> })}</div>);

  const qEvents = now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent);
  const quarantinedIds = new Set(qEvents.map((e) => e.mandate_id));
  const beforeIds = new Set(before.snapshot.mandates.map((m) => m.id));
  const rootOf = (ms: Snap[], id: string) => { const byId = new Map(ms.map((m) => [m.id, m])); let c = byId.get(id); while (c?.parent_id) c = byId.get(c.parent_id); return c; };
  // Only the authority trees the quarantine actually acted on, and only mandates that EXISTED before it (later issuances are not part of this picture).
  const rootIds = new Set(Array.from(quarantinedIds).map((id) => (id ? rootOf(before.snapshot.mandates, id)?.id : undefined)).filter((x): x is string => !!x));
  const nowSame = now.snapshot.mandates.filter((m) => beforeIds.has(m.id));
  const rootsFor = (ms: Snap[]) => ms.filter((m) => rootIds.has(m.id));
  // attempts judged against the contained mandates (requests under mandates issued later are judged on their own)
  const afterAttempts = now.timeline.filter((e) => e.id > q.id && e.agent_id === agent && e.kind === "action" && e.chain.some((c) => quarantinedIds.has(c.id) || (c.agent_id === agent && beforeIds.has(c.id))));
  const issuedLater = now.snapshot.mandates.filter((m) => m.agent_id === agent && !m.revoked && !beforeIds.has(m.id)).length;
  const under = (ms: Snap[], root: string) => { const out = new Set([root]); let g = true; while (g) { g = false; for (const m of ms) if (m.parent_id && out.has(m.parent_id) && !out.has(m.id)) { out.add(m.id); g = true; } } return out; };
  const treeIds = new Set(rootsFor(nowSame).flatMap((r) => Array.from(under(nowSame, r.id))));
  const unrelated = Array.from(new Set(nowSame.filter((m) => treeIds.has(m.id) && m.agent_id !== agent && !m.revoked).map((m) => m.agent_id)));

  const Tree = ({ ms, phase, root }: { ms: Snap[]; phase: "before" | "after"; root: Snap }) => {
    const kids = (id: string) => ms.filter((m) => m.parent_id === id);
    const node = (m: Snap, depth: number): React.ReactNode => {
      const isMine = m.agent_id === agent; const wasHit = quarantinedIds.has(m.id) || (phase === "after" && m.revoked && isMine);
      const kind = m.revoked ? "revoked" : isMine && phase === "after" ? "kept" : isMine ? "suspect" : "active";
      const border = kind === "revoked" ? "border-deny/60 bg-deny-soft" : kind === "kept" ? "border-review/60 bg-review-soft" : kind === "suspect" ? "border-accent/60 bg-accent-soft" : "border-line bg-surface-2";
      return (<li key={m.id} className="relative">
        <div className={`rounded-md border px-2.5 py-1.5 text-xs ${border}`} data-state={kind} data-agent={m.agent_id}>
          <div className="flex flex-wrap items-center gap-1.5"><span className={`font-mono ${kind === "revoked" ? "line-through decoration-deny" : ""}`}>{m.agent_id}</span>
            {kind === "revoked" && <Chip tone="deny">{m.revoked_event_id ? t("revoked · #{id}", { id: m.revoked_event_id }) : t("revoked")}</Chip>}
            {kind === "kept" && <Chip tone="review">{t("not revoked · shared authority")}</Chip>}
            {kind === "suspect" && <Chip tone="accent">{t("under review")}</Chip>}
            {kind === "active" && <Chip tone="allow">{t("active")}</Chip>}
            {wasHit && phase === "after" && kind === "revoked" && <span className="text-fg-subtle">{t("cut by the quarantine")}</span>}</div>
          <div className="mt-0.5 text-fg-subtle">{t("{label} · {used} used of {cap}", { label: m.label ?? t("mandate"), used: brl(m.used_cents), cap: brl(m.cap_cents) })}</div></div>
        {kids(m.id).length > 0 && <ul className="ml-3 mt-1.5 space-y-1.5 border-l border-line-strong pl-3">{kids(m.id).map((k) => node(k, depth + 1))}</ul>}
      </li>);
    };
    return <ul className="space-y-1.5">{node(root, 0)}</ul>;
  };
  const pane = (title: string, sub: string, ms: Snap[], phase: "before" | "after") => (
    <div className={phase === "after" ? "reveal" : ""} key={phase + q.id}>
      <div className="mb-2"><div className="eyebrow text-fg-muted">{title}</div><div className="text-[11px] text-fg-subtle">{sub}</div></div>
      <div className="space-y-3"><div className="flex items-center gap-2 text-xs text-fg-muted"><Chip>{t("Human authority")}</Chip><span aria-hidden>↓</span></div>
        {rootsFor(ms).map((r) => <Tree key={r.id} ms={ms} phase={phase} root={r} />)}</div>
    </div>);
  const partial = nowSame.some((m) => m.agent_id === agent && !m.revoked);
  return (
    <div className="rounded-lg border border-line bg-surface-1 p-4" aria-label={t("Digital Quarantine of {agent}", { agent })}>
      <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="font-medium">{fill(t("Digital Quarantine · {agent}"), { agent: <span className="font-mono">{agent}</span> })}</h3>
        <Chip tone={partial ? "review" : "allow"}>{t(partial ? "partial: shared authority left active" : "complete for the authority it held")}</Chip>
        <span className="text-xs text-fg-subtle">{t(now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent).length > 1 ? "recorded as events {ids}" : "recorded as event {ids}", { ids: now.timeline.filter((e) => e.kind === "quarantine" && e.agent_id === agent).map((e) => `#${e.id}`).join(", ") })}</span></div>
      <div className={`grid gap-6 ${compact ? "" : "md:grid-cols-2"}`}>
        {pane(t("Before"), t("as of event #{id}", { id: q.id - 1 }), before.snapshot.mandates, "before")}
        {pane(t("After"), t("now, event #{id}", { id: now.snapshot.as_of_event ?? now.timeline[now.timeline.length - 1]?.id ?? q.id }), nowSame, "after")}
      </div>
      <div className="mt-4 grid gap-3 border-t border-line pt-3 text-xs md:grid-cols-2">
        <div><div className="eyebrow text-fg-subtle">{t("Requests by {agent} after the quarantine", { agent })}</div>
          {afterAttempts.length === 0 ? <p className="mt-1 text-fg-muted">{t("No request under the contained mandates since the quarantine yet.")}</p> :
            <ul className="mt-1 space-y-1">{afterAttempts.slice(0, 3).map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2"><span className="tabular-nums text-fg-subtle">#{e.id}</span>{e.decision && <DecisionBadge decision={e.decision} size="sm" />}<span className="text-fg-muted">{REASON[e.reason_code ?? ""] ? t(REASON[e.reason_code ?? ""].label) : e.reason_code}</span><span className="text-fg-subtle">· {e.consequence === "NOT_EXECUTED" ? t("not executed") : e.consequence === "EXECUTED_SIMULATED" ? t("executed (simulated)") : ""}</span></li>)}</ul>}</div>
        <div><div className="eyebrow text-fg-subtle">{t("Unrelated agents")}</div>
          <p className="mt-1 text-fg-muted">{unrelated.length ? <>{fill(t("Still holding active authority: {agents}"), { agents: unrelated.map((a) => <span key={a} className="mr-1.5 font-mono">{a}</span>) })}</> : t("None share this authority tree.")}</p></div>
      </div>
      {issuedLater > 0 && <p className="mt-2 text-[11px] text-fg-subtle">{t("{n} active mandate(s) were issued to {agent} after the quarantine. They are not part of this picture and are judged on their own.", { n: issuedLater, agent })}</p>}
      <p className="mt-3 text-[11px] text-fg-subtle">{t("Scope: revokes the mandates the agent held in this session. It does not rotate or disable its credential or anything outside ASPEN.")} <Link href="/blackbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">{t("Reconstruct in BLACKBOX →")}</Link></p>
    </div>);
}
