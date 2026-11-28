"use client";
import { Fragment, useMemo, useState } from "react";
import { useSession } from "@/ui/session";
import { Button, Card, Chip, DecisionBadge, EmptyState, Notice, PageHeader, Skeleton, SourceBadge, Table, brl, time, REASON, Mono } from "@/ui/kit";

export default function Activity() {
  const { state, run } = useSession(); const [d, setD] = useState("ALL"); const [k, setK] = useState("ALL"); const [q, setQ] = useState(""); const [open, setOpen] = useState<number | null>(null);
  const rows = useMemo(() => (state?.events ?? []).filter((e) => (d === "ALL" || e.decision === d) && (k === "ALL" || e.kind === k) &&
    (!q || `${e.agent_id} ${e.summary} ${e.reason_code} ${e.source}`.toLowerCase().includes(q.toLowerCase()))), [state, d, k, q]);
  const exportJson = () => { const blob = new Blob([JSON.stringify({ session: run, exported_at: new Date().toISOString(), trail_intact: state?.trail_intact, events: state?.events, mandates: state?.mandates, pending_reviews: state?.pending_reviews }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `aspen-evidence-${run}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const kinds = ["ALL", ...Array.from(new Set((state?.events ?? []).map((e) => e.kind)))];
  return (
    <>
      <PageHeader eyebrow="ASPEN · Evidence trail" title="Activity & Logs" subtitle="Every request, decision, delegation, hand-off and revocation of this session, with its source and reason." right={<Button variant="secondary" onClick={exportJson} disabled={!state}>Download evidence (JSON)</Button>} />
      <div className="mb-4"><Notice>Integrity: events are hash-chained per session and the chain is re-verified on every refresh ({state ? (state.trail_intact ? "currently intact" : "ALTERED: a stored event does not match its hash") : "…"}). This detects edits to stored events <b>within the trust model</b>; it is not an absolutely immutable ledger — truncating the tail or rewriting the chain with a recomputed hash by someone with database write access would not be detected. Sessions are meant to last about 24 h; their records are removed by a cleanup job, typically within about 48 h (no guaranteed deletion time).</Notice></div>
      <Card title={`Events (${rows.length}) · newest first`} right={<div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="sr-only" htmlFor="fd">Decision</label><select id="fd" value={d} onChange={(e) => setD(e.target.value)} className="rounded-md border border-line-strong bg-surface-2 px-2 py-1">{["ALL", "ALLOW", "DENY", "REVIEW"].map((x) => <option key={x}>{x}</option>)}</select>
        <label className="sr-only" htmlFor="fk">Kind</label><select id="fk" value={k} onChange={(e) => setK(e.target.value)} className="rounded-md border border-line-strong bg-surface-2 px-2 py-1">{kinds.map((x) => <option key={x}>{x}</option>)}</select>
        <label className="sr-only" htmlFor="fq">Search</label><input id="fq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="w-40 rounded-md border border-line-strong bg-surface-2 px-2 py-1" /></div>}>
        {!state ? <Skeleton className="h-48" /> : rows.length === 0 ? <EmptyState title="No events match" hint="Run a scenario or mission, or clear the filters." /> :
          <Table caption="Session events" head={["Time", "Kind", "Source", "Agent", "Decision", "Amount", "Reason / summary"]}>{rows.map((e) => (
            <Fragment key={e.id}><tr className="cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2" onClick={() => setOpen(open === e.id ? null : e.id)} tabIndex={0} onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id}>
              <td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><Chip>{e.kind}</Chip></td><td className="px-3 py-2.5"><SourceBadge source={e.source} /></td><td className="px-3 py-2.5 font-mono">{e.agent_id ?? "unknown"}</td>
              <td className="px-3 py-2.5">{e.decision ? <DecisionBadge decision={e.decision} size="sm" /> : <span className="text-fg-subtle">—</span>}</td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
              <td className="px-3 py-2.5"><div className="text-fg-muted">{e.reason_code ? REASON[e.reason_code]?.label ?? e.reason_code : e.summary}</div>{e.reason_code && REASON[e.reason_code] && <div className="text-[11px] text-fg-subtle">{REASON[e.reason_code].rule} · #{e.id}</div>}</td></tr>
              {open === e.id && <tr className="bg-surface-2"><td colSpan={7} className="px-3 py-2.5 text-[11px] text-fg-muted"><div>#{e.id} · {e.kind} · {e.reason_code ?? "—"} · {e.summary}</div>{e.mandate_id && <div>mandate <Mono>{e.mandate_id}</Mono></div>}</td></tr>}</Fragment>))}</Table>}
      </Card>
    </>
  );
}
