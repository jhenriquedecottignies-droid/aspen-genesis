"use client";
import { Fragment, useMemo, useState } from "react";
import { useSession } from "@/ui/session";
import { useT, tr } from "@/i18n";
import { Button, Card, Chip, DecisionBadge, EmptyState, Notice, PageHeader, Skeleton, SourceBadge, Table, brl, time, REASON, Mono } from "@/ui/kit";

const SUMMARY_PATTERNS: [RegExp, string][] = [
  [/^scenario (\d+) started: (.*)$/, "scenario {1} started: {2}"],
  [/^delegation: (.*)$/, "delegation: {1}"],
  [/^PASSPORT delegated R\$ 3,000 \(R\$ 2,000 per payment\) to (.+): a subset of the parent$/, "PASSPORT delegated R$ 3,000 (R$ 2,000 per payment) to {1}: a subset of the parent"],
  [/^task origin: human authority — ([\s\S]*)$/, "task origin: human authority — {1}"],
  [/^PASSPORT issued root mandate to procurement-llm \(cap R\$ (.+)\)$/, "PASSPORT issued root mandate to procurement-llm (cap R$ {1})"],
  [/^delegation request → finance-llm: cap R\$ (.+), recipients \[(.*)\]$/, "delegation request → finance-llm: cap R$ {1}, recipients [{2}]"],
  [/^task from procurement-llm: ([\s\S]*)$/, "task from procurement-llm: {1}"],
  [/^real LLM, (\d+) step\(s\), (\d+) ms$/, "real LLM, {1} step(s), {2} ms"],
  [/^FALLBACK \(not an LLM\): ([\s\S]*)$/, "FALLBACK (not an LLM): {1}"],
  [/^instruction: ([\s\S]*)$/, "instruction: {1}"],
  [/^human authorization \((.+)\) by (.+): (.+)$/, "human authorization ({1}) by {2}: {3}"],
  [/^supervised quarantine of (\S+): revoked (\d+) mandate\(s\) from (\S+)([\s\S]*)$/, "supervised quarantine of {1}: revoked {2} mandate(s) from {3}{4}"],
  [/^crash test "(.*)" started \[(.*)\]$/, "crash test \"{1}\" started [{2}]"],
  [/^crash test delegation: (.*)$/, "crash test delegation: {1}"],
];
/** Event summaries are English text from the engines: translate the static parts at display (presentation only). */
function trSummary(s: string): string {
  const x = tr(s); if (x !== s) return x;
  for (const [re, key] of SUMMARY_PATTERNS) { const m = re.exec(s); if (m) { const v: Record<string, string> = {}; m.slice(1).forEach((g, i) => { v[String(i + 1)] = tr(g ?? ""); }); return tr(key, v); } }
  return s;
}

export default function Activity() {
  const { t } = useT();
  const { state, run } = useSession(); const [d, setD] = useState("ALL"); const [k, setK] = useState("ALL"); const [q, setQ] = useState(""); const [open, setOpen] = useState<number | null>(null);
  const rows = useMemo(() => (state?.events ?? []).filter((e) => (d === "ALL" || e.decision === d) && (k === "ALL" || e.kind === k) &&
    (!q || `${e.agent_id} ${e.summary} ${e.reason_code} ${e.source}`.toLowerCase().includes(q.toLowerCase()))), [state, d, k, q]);
  const exportJson = () => { const blob = new Blob([JSON.stringify({ session: run, exported_at: new Date().toISOString(), trail_intact: state?.trail_intact, events: state?.events, mandates: state?.mandates, pending_reviews: state?.pending_reviews }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `aspen-evidence-${run}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const kinds = ["ALL", ...Array.from(new Set((state?.events ?? []).map((e) => e.kind)))];
  return (
    <>
      <PageHeader eyebrow={t("ASPEN · Evidence trail")} title={t("Activity & Logs")} subtitle={t("Every request, decision, delegation, hand-off and revocation of this session, with its source and reason.")} right={<Button variant="secondary" onClick={exportJson} disabled={!state}>{t("Download evidence (JSON)")}</Button>} />
      <div className="mb-4"><Notice>{t("Integrity: events are hash-chained per session and the chain is re-verified on every refresh (")}{state ? (state.trail_intact ? t("currently intact") : t("ALTERED: a stored event does not match its hash")) : "…"}{t("). This detects edits to stored events")} <b>{t("within the trust model")}</b>{t("; it is not an absolutely immutable ledger — truncating the tail or rewriting the chain with a recomputed hash by someone with database write access would not be detected. Sessions are meant to last about 24 h; their records are removed by a cleanup job, typically within about 48 h (no guaranteed deletion time).")}</Notice></div>
      <Card title={t("Events ({n}) · newest first", { n: rows.length })} right={<div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="sr-only" htmlFor="fd">{t("Decision")}</label><select id="fd" value={d} onChange={(e) => setD(e.target.value)} className="rounded-md border border-line-strong bg-surface-2 px-2 py-1">{["ALL", "ALLOW", "DENY", "REVIEW"].map((x) => <option key={x} value={x}>{x === "ALL" ? t("ALL") : x}</option>)}</select>
        <label className="sr-only" htmlFor="fk">{t("Kind")}</label><select id="fk" value={k} onChange={(e) => setK(e.target.value)} className="rounded-md border border-line-strong bg-surface-2 px-2 py-1">{kinds.map((x) => <option key={x} value={x}>{x === "ALL" ? t("ALL") : t(x)}</option>)}</select>
        <label className="sr-only" htmlFor="fq">{t("Search")}</label><input id="fq" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search…")} className="w-40 rounded-md border border-line-strong bg-surface-2 px-2 py-1" /></div>}>
        {!state ? <Skeleton className="h-48" /> : rows.length === 0 ? <EmptyState title={t("No events match")} hint={t("Run a scenario or mission, or clear the filters.")} /> :
          <Table caption={t("Session events")} head={[t("Time"), t("Kind"), t("Source"), t("Agent"), t("Decision"), t("Amount"), t("Reason / summary")]}>{rows.map((e) => (
            <Fragment key={e.id}><tr className="cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2" onClick={() => setOpen(open === e.id ? null : e.id)} tabIndex={0} onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id}>
              <td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><Chip>{t(e.kind)}</Chip></td><td className="px-3 py-2.5"><SourceBadge source={e.source} /></td><td className="px-3 py-2.5 font-mono">{e.agent_id ?? t("unknown")}</td>
              <td className="px-3 py-2.5">{e.decision ? <DecisionBadge decision={e.decision} size="sm" /> : <span className="text-fg-subtle">—</span>}</td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
              <td className="px-3 py-2.5"><div className="text-fg-muted">{e.reason_code ? (REASON[e.reason_code] ? t(REASON[e.reason_code].label) : e.reason_code) : e.summary ? trSummary(e.summary) : e.summary}</div>{e.reason_code && REASON[e.reason_code] && <div className="text-[11px] text-fg-subtle">{t(REASON[e.reason_code].rule)} · #{e.id}</div>}</td></tr>
              {open === e.id && <tr className="bg-surface-2"><td colSpan={7} className="px-3 py-2.5 text-[11px] text-fg-muted"><div>#{e.id} · {e.kind} · {e.reason_code ?? "—"} · {e.summary ? trSummary(e.summary) : e.summary}</div>{e.mandate_id && <div>{t("mandate")} <Mono>{e.mandate_id}</Mono></div>}</td></tr>}</Fragment>))}</Table>}
      </Card>
    </>
  );
}
