"use client";
import { useMemo, useState } from "react";
import type { Ev } from "@/ui/session";
import { useSession } from "@/ui/session";
import { useT, tr } from "@/i18n";
import { Button, Chip, DecisionBadge, EmptyState, KV, Notice, Skeleton, SourceBadge, Table, brl, time, REASON, Mono } from "@/ui/kit";
import { Drawer, Hero, Metric, MetricRow, Section } from "@/ui/ds";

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

type Group = "none" | "kind" | "agent";
const SEL = "rounded-md border border-line-strong bg-surface-2 px-2.5 py-1.5 text-sm";

export default function Activity() {
  const { t } = useT();
  const { state, run } = useSession(); const [d, setD] = useState("ALL"); const [k, setK] = useState("ALL"); const [q, setQ] = useState(""); const [open, setOpen] = useState<number | null>(null); const [g, setG] = useState<Group>("none");
  const all = useMemo(() => state?.events ?? [], [state]);
  const rows = useMemo(() => all.filter((e) => (d === "ALL" || e.decision === d) && (k === "ALL" || e.kind === k) &&
    (!q || `${e.agent_id} ${e.summary} ${e.reason_code} ${e.source}`.toLowerCase().includes(q.toLowerCase()))), [all, d, k, q]);
  const groups = useMemo(() => {
    if (g === "none") return [{ key: "", label: "", rows }];
    const m = new Map<string, Ev[]>(); for (const e of rows) { const key = g === "kind" ? e.kind : e.agent_id ?? ""; m.set(key, [...(m.get(key) ?? []), e]); }
    return [...m.entries()].map(([key, r]) => ({ key, label: g === "kind" ? t(key) : key || t("unknown"), rows: r }));
  }, [rows, g, t]);
  const exportJson = () => { const blob = new Blob([JSON.stringify({ session: run, exported_at: new Date().toISOString(), trail_intact: state?.trail_intact, events: state?.events, mandates: state?.mandates, pending_reviews: state?.pending_reviews }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `aspen-evidence-${run}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const kinds = ["ALL", ...Array.from(new Set(all.map((e) => e.kind)))];
  const n = (x: string) => all.filter((e) => e.decision === x).length;
  const sel = all.find((e) => e.id === open) ?? null;
  const filtered = d !== "ALL" || k !== "ALL" || !!q;
  return (
    <>
      <Hero eyebrow={t("ASPEN · Evidence trail")} title={t("Activity & Logs")} question={t("What did the agents and the controls do in this session?")} right={<Button variant="secondary" onClick={exportJson} disabled={!state}>{t("Download evidence (JSON)")}</Button>} />
      {state && <MetricRow cols={4}>
        <Metric label={t("Events")} value={all.length} />
        <Metric label="ALLOW" value={n("ALLOW")} tone="allow" /><Metric label="DENY" value={n("DENY")} tone="deny" /><Metric label="REVIEW" value={n("REVIEW")} tone="review" />
      </MetricRow>}
      <div className="mb-8 mt-5"><Notice tone={state && !state.trail_intact ? "review" : "neutral"}>{t("Integrity: events are hash-chained per session and the chain is re-verified on every refresh (")}{state ? (state.trail_intact ? t("currently intact") : t("ALTERED: a stored event does not match its hash")) : "…"}{t("). This detects edits to stored events")} <b>{t("within the trust model")}</b>{t("; it is not an absolutely immutable ledger — truncating the tail or rewriting the chain with a recomputed hash by someone with database write access would not be detected. Sessions are meant to last about 24 h; their records are removed by a cleanup job, typically within about 48 h (no guaranteed deletion time).")}</Notice></div>
      <Section title={t("Events ({n}) · newest first", { n: rows.length })} right={<div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t("Decision")} className="flex flex-wrap gap-1">{["ALL", "ALLOW", "DENY", "REVIEW"].map((x) => <button key={x} type="button" aria-pressed={d === x} onClick={() => setD(x)} className={`min-h-[32px] rounded-md px-2.5 text-sm ${d === x ? "bg-surface-3 text-fg" : "text-fg-muted hover:bg-surface-2"}`}>{x === "ALL" ? t("ALL") : x}</button>)}</div>
        <label className="sr-only" htmlFor="fk">{t("Kind")}</label><select id="fk" value={k} onChange={(e) => setK(e.target.value)} className={SEL}>{kinds.map((x) => <option key={x} value={x}>{x === "ALL" ? t("ALL") : t(x)}</option>)}</select>
        <label className="sr-only" htmlFor="fg">{t("Group by")}</label><select id="fg" value={g} onChange={(e) => setG(e.target.value as Group)} className={SEL}><option value="none">{t("No grouping")}</option><option value="kind">{t("Group by kind")}</option><option value="agent">{t("Group by agent")}</option></select>
        <label className="sr-only" htmlFor="fq">{t("Search")}</label><input id="fq" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search…")} className={`${SEL} w-40`} /></div>}>
        {!state ? <Skeleton className="h-48" /> : rows.length === 0 ? <EmptyState title={t("No events match")} hint={t("Run a scenario or mission, or clear the filters.")} action={filtered ? <Button variant="secondary" onClick={() => { setD("ALL"); setK("ALL"); setQ(""); }}>{t("Clear filters")}</Button> : undefined} /> :
          <div className="space-y-6">{groups.map((grp) => (
            <div key={grp.key}>{grp.label && <h3 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">{grp.label}<span className="text-xs font-normal tabular-nums text-fg-subtle">{grp.rows.length}</span></h3>}
              <Table caption={grp.label ? t("Session events: {group}", { group: grp.label }) : t("Session events")} head={[t("Time"), t("Kind"), t("Source"), t("Agent"), t("Decision"), t("Amount"), t("Reason / summary")]}>{grp.rows.map((e) => (
                <tr key={e.id} className="cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2" onClick={() => setOpen(e.id)} tabIndex={0} onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), setOpen(e.id))} aria-label={t("Event #{id}: inspect", { id: e.id })}>
                  <td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><Chip>{t(e.kind)}</Chip></td><td className="px-3 py-2.5"><SourceBadge source={e.source} /></td><td className="px-3 py-2.5 font-mono">{e.agent_id ?? t("unknown")}</td>
                  <td className="px-3 py-2.5">{e.decision ? <DecisionBadge decision={e.decision} size="sm" /> : <span className="text-fg-subtle">—</span>}</td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
                  <td className="px-3 py-2.5 text-fg-muted">{e.reason_code ? (REASON[e.reason_code] ? t(REASON[e.reason_code].label) : e.reason_code) : e.summary ? trSummary(e.summary) : e.summary}</td></tr>))}</Table></div>))}</div>}
      </Section>
      <Drawer open={!!sel} onClose={() => setOpen(null)} title={sel ? t("Event #{id}", { id: sel.id }) : ""} subtitle={t("Inspect")}>
        {sel && <div className="space-y-4">
          {sel.decision && <div><DecisionBadge decision={sel.decision} /></div>}
          {sel.summary && <p className="text-sm text-fg-muted">{trSummary(sel.summary)}</p>}
          <dl><KV k={t("Time")}>{new Date(sel.ts).toLocaleString()}</KV><KV k={t("Kind")}>{t(sel.kind)}</KV><KV k={t("Source")}><SourceBadge source={sel.source} /></KV><KV k={t("Agent")}><Mono>{sel.agent_id ?? t("unknown")}</Mono></KV>
            {sel.amount_cents != null && <KV k={t("Amount")}>{brl(sel.amount_cents)}</KV>}
            <KV k={t("Reason code")}><Mono>{sel.reason_code ?? "—"}</Mono></KV>
            {sel.reason_code && REASON[sel.reason_code] && <KV k={t("Rule")}>{t(REASON[sel.reason_code].rule)}</KV>}
            {sel.mandate_id && <KV k={t("mandate")}><Mono>{sel.mandate_id}</Mono></KV>}</dl>
        </div>}
      </Drawer>
    </>
  );
}
