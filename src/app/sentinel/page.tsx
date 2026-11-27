"use client";
import { useMemo, useState } from "react";
import { useSession } from "@/ui/session";
import { Button, Card, DecisionBadge, EmptyState, Icon, PageHeader, Skeleton, SourceBadge, Stat, Table, brl, time, REASON } from "@/ui/kit";

const RULES = ["Agent identity", "Mandate signature", "Chain integrity", "Revocation", "Validity window", "Scope: tools", "Scope: recipients", "Per-transaction limit", "Shared budget (atomic)", "Idempotency", "Review threshold"];

export default function Sentinel() {
  const { state } = useSession(); const [f, setF] = useState<"ALL" | "ALLOW" | "DENY" | "REVIEW">("ALL");
  const acts = useMemo(() => (state?.events ?? []).filter((e) => e.kind === "action"), [state]);
  const byRule = useMemo(() => { const m: Record<string, number> = {}; for (const e of acts) if (e.decision !== "ALLOW") { const r = REASON[e.reason_code ?? ""]?.rule ?? "Other"; m[r] = (m[r] ?? 0) + 1; } return m; }, [acts]);
  const allowed = acts.filter((e) => e.decision === "ALLOW" && !e.summary?.startsWith("replayed")), denied = acts.filter((e) => e.decision === "DENY"), review = acts.filter((e) => e.decision === "REVIEW");
  const bySrc = (s: string) => acts.filter((e) => e.source === s).length;
  const rows = acts.filter((e) => f === "ALL" || e.decision === f);
  return (
    <>
      <PageHeader title="SENTINEL" subtitle="The Digital Trust Border. Every request an agent makes crosses it, and nothing reaches the executor without an ALLOW. The executor has no route of its own." />
      <Card className="mb-5" title="Digital Trust Border · live">
        {!state ? <Skeleton className="h-56" /> : (
          <div className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1.2fr_auto_1fr]">
            <div className="rounded-md border border-line bg-surface-2 p-3"><div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">Incoming requests</div>
              <ul className="space-y-1.5 text-xs">{[["real_agent", "Real LLM agents"], ["deterministic_fallback", "Deterministic fallback"], ["deterministic_scenario", "Deterministic scenarios"], ["external", "External API"]].map(([k, l]) => (
                <li key={k} className="flex items-center justify-between"><span className="text-fg-muted">{l}</span><span className="tabular-nums font-semibold">{bySrc(k)}</span></li>))}</ul>
              <div className="mt-3 border-t border-line pt-2 text-lg font-semibold tabular-nums">{acts.length}<span className="ml-1 text-xs font-normal text-fg-subtle">total</span></div></div>
            <div className="hidden items-center text-fg-subtle md:flex" aria-hidden><Icon.arrow /></div>
            <div className="rounded-md border border-accent/40 bg-accent-soft/40 p-3"><div className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-accent"><Icon.shield />SENTINEL · checks in order</div>
              <ol className="grid grid-cols-1 gap-x-3 gap-y-1 text-xs sm:grid-cols-2">{RULES.map((r, i) => (<li key={r} className="flex items-center justify-between gap-2"><span className="text-fg-muted"><span className="mr-1 font-mono text-[11px] text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>{r}</span>
                {byRule[r] ? <span className="rounded-sm bg-deny-soft px-1 text-[11px] font-semibold text-deny tabular-nums" title="requests stopped by this rule">{byRule[r]}</span> : null}</li>))}</ol></div>
            <div className="hidden items-center text-fg-subtle md:flex" aria-hidden><Icon.arrow /></div>
            <div className="space-y-2">
              <div className="rounded-md border border-allow/30 bg-allow-soft p-3"><div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-allow"><Icon.check />Executed (simulated)</div><div className="text-lg font-semibold tabular-nums">{allowed.length}</div><div className="text-xs text-fg-muted">{brl(allowed.reduce((a, e) => a + (e.amount_cents ?? 0), 0))}</div></div>
              <div className="rounded-md border border-review/30 bg-review-soft p-3"><div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-review"><Icon.pause />Held for review</div><div className="text-lg font-semibold tabular-nums">{review.length}</div><div className="text-xs text-fg-muted">never executed</div></div>
              <div className="rounded-md border border-deny/30 bg-deny-soft p-3"><div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-deny"><Icon.x />Blocked</div><div className="text-lg font-semibold tabular-nums">{denied.length}</div><div className="text-xs text-fg-muted">stopped before execution</div></div></div>
          </div>)}
        <p className="mt-3 text-[11px] text-fg-subtle">Counts are this session&apos;s real decisions. Fail-closed: if SENTINEL itself fails, the request is denied and nothing executes.</p>
      </Card>

      <Card title="Decisions" right={<div className="flex gap-1" role="group" aria-label="Filter decisions">{(["ALL", "ALLOW", "DENY", "REVIEW"] as const).map((x) => <Button key={x} variant={f === x ? "secondary" : "ghost"} onClick={() => setF(x)}>{x}</Button>)}</div>}>
        {!state ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState title="No decisions to show" hint="Run a scenario from the Command Center or the Authority Flow page." /> :
          <Table caption="SENTINEL decisions" head={["Time", "Source", "Agent", "Decision", "Amount", "Rule applied", "Consequence"]}>{rows.map((e) => (
            <tr key={e.id}><td className="px-3 py-2 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2"><SourceBadge source={e.source} /></td><td className="px-3 py-2 font-mono">{e.agent_id ?? "unknown"}</td>
              <td className="px-3 py-2"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
              <td className="px-3 py-2 text-fg-muted"><div>{REASON[e.reason_code ?? ""]?.rule ?? "—"}</div><div className="text-[11px] text-fg-subtle">{REASON[e.reason_code ?? ""]?.label ?? e.reason_code}</div></td>
              <td className="px-3 py-2 text-fg-muted">{e.decision === "ALLOW" && !e.summary?.startsWith("replayed") ? "Executed (simulated)" : e.summary?.startsWith("replayed") ? "Replay: not executed again" : "Not executed"}</td></tr>))}</Table>}
      </Card>
    </>
  );
}
