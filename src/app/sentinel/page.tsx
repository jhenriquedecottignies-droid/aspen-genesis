"use client";
import { useMemo, useState } from "react";
import { useT } from "@/i18n";
import { useSession } from "@/ui/session";
import { Button, Card, Chip, DecisionBadge, EmptyState, Eyebrow, Icon, PageHeader, Skeleton, SourceBadge, Table, brl, time, REASON } from "@/ui/kit";

const RULES = ["Agent identity", "Mandate signature", "Chain integrity", "Revocation", "Validity window", "Scope: tools", "Scope: recipients", "Per-transaction limit", "Shared budget (atomic)", "Idempotency", "Review threshold"];
const SOURCES: [string, string][] = [["real_agent", "Real LLM agents"], ["deterministic_fallback", "Deterministic fallback"], ["deterministic_scenario", "Deterministic scenarios"], ["external", "External API"]];

export default function Sentinel() {
  const { t } = useT(); const { state } = useSession(); const [f, setF] = useState<"ALL" | "ALLOW" | "DENY" | "REVIEW">("ALL");
  const acts = useMemo(() => (state?.events ?? []).filter((e) => e.kind === "action"), [state]);
  const byRule = useMemo(() => { const m: Record<string, number> = {}; for (const e of acts) if (e.decision !== "ALLOW") { const r = REASON[e.reason_code ?? ""]?.rule ?? "Other"; m[r] = (m[r] ?? 0) + 1; } return m; }, [acts]);
  const replay = (e: { summary: string | null }) => !!e.summary?.startsWith("replayed");
  const allowed = acts.filter((e) => e.decision === "ALLOW" && !replay(e)), denied = acts.filter((e) => e.decision === "DENY"), review = acts.filter((e) => e.decision === "REVIEW");
  const bySrc = (s: string) => acts.filter((e) => e.source === s).length;
  const rows = acts.filter((e) => f === "ALL" || e.decision === f);
  const last = acts[0];
  const conseq = (e: { decision: string | null; summary: string | null }) => e.decision === "ALLOW" && !replay(e) ? t("Executed (simulated)") : replay(e) ? t("Replay: not executed again") : e.decision === "REVIEW" ? t("Held: not executed") : t("Not executed");
  return (
    <>
      <PageHeader eyebrow={t("ASPEN SENTINEL · Runtime Authorization")} title="SENTINEL" subtitle={t("The Digital Trust Border. Every request an agent makes crosses it, and nothing reaches the executor without an ALLOW. The executor has no route of its own.")} />
      <Card className="mb-5" title={t("Digital Trust Border · live")} right={<span className="text-xs text-fg-subtle">{t("fail-closed: if SENTINEL fails, the request is denied")}</span>}>
        {!state ? <Skeleton className="h-64" /> : (
          <div className="grid items-stretch gap-4 md:grid-cols-[1fr_auto_1.5fr_auto_1fr]">
            <div><Eyebrow tone="subtle">{t("Outside · agent requests")}</Eyebrow>
              <ul className="mt-3 space-y-2 text-sm">{SOURCES.map(([k, l]) => (<li key={k} className="flex items-center justify-between border-b border-line pb-2"><span className="text-fg-muted">{t(l)}</span><span className="font-semibold tabular-nums">{bySrc(k)}</span></li>))}</ul>
              <div className="mt-3 text-2xl font-semibold tabular-nums">{acts.length}<span className="ml-1.5 text-xs font-normal text-fg-subtle">{t("requests reached the border")}</span></div></div>
            <div className="hidden items-center text-fg-subtle md:flex" aria-hidden><Icon.arrow /></div>
            <div className="rounded-md border border-accent/60 bg-accent-soft/30 p-4"><div className="eyebrow flex items-center gap-1.5 text-accent-fg"><Icon.shield />{t("The border · SENTINEL checks, in order")}</div>
              <ol className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-2">{RULES.map((r, i) => (<li key={r} className="flex items-center justify-between gap-2"><span className="text-fg-muted"><span className="mr-1.5 font-mono text-[11px] text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>{t(r)}</span>
                {byRule[r] ? <span className="rounded-sm bg-deny-soft px-1.5 text-[11px] font-semibold tabular-nums text-deny" title={t("requests stopped by this rule")} aria-label={t("{n} stopped", { n: byRule[r] })}>{byRule[r]}</span> : null}</li>))}</ol></div>
            <div className="hidden items-center text-fg-subtle md:flex" aria-hidden><Icon.arrow /></div>
            <div className="space-y-2.5">
              <Eyebrow tone="subtle">{t("Inside · recorded consequence")}</Eyebrow>
              <div className="rounded-md border border-allow/30 bg-allow-soft p-3"><div className="eyebrow flex items-center gap-1 text-allow"><Icon.check />{t("Executed (simulated)")}</div><div className="mt-1 text-xl font-semibold tabular-nums">{allowed.length}</div><div className="text-xs text-fg-muted">{brl(allowed.reduce((a, e) => a + (e.amount_cents ?? 0), 0))}</div></div>
              <div className="rounded-md border border-review/30 bg-review-soft p-3"><div className="eyebrow flex items-center gap-1 text-review"><Icon.pause />{t("Held for review")}</div><div className="mt-1 text-xl font-semibold tabular-nums">{review.length}</div><div className="text-xs text-fg-muted">{t("never executed on their own")}</div></div>
              <div className="rounded-md border border-deny/30 bg-deny-soft p-3"><div className="eyebrow flex items-center gap-1 text-deny"><Icon.x />{t("Blocked")}</div><div className="mt-1 text-xl font-semibold tabular-nums">{denied.length}</div><div className="text-xs text-fg-muted">{t("stopped before execution")}</div></div></div>
          </div>)}
        <p className="mt-4 text-[11px] text-fg-subtle">{t("Counts are this session's real decisions, read from the backend.")}</p>
      </Card>

      {last && (
        <Card className="mb-5" title={t("Latest request at the border")}>
          <div className="grid gap-4 md:grid-cols-4">
            <div><Eyebrow tone="subtle">{t("Request")}</Eyebrow><div className="mt-1 text-sm"><span className="font-mono">{last.agent_id ?? t("unknown agent")}</span><div className="text-lg font-semibold tabular-nums">{last.amount_cents != null ? brl(last.amount_cents) : "—"}</div></div></div>
            <div><Eyebrow tone="subtle">{t("Decision")}</Eyebrow><div className="mt-1.5"><DecisionBadge decision={last.decision} /></div><div className="mt-1.5"><SourceBadge source={last.source} /></div></div>
            <div className="md:col-span-1"><Eyebrow tone="subtle">{t("Justification")}</Eyebrow><div className="mt-1 text-sm font-medium">{t(REASON[last.reason_code ?? ""]?.rule ?? "—")}</div><div className="text-xs text-fg-muted">{t(REASON[last.reason_code ?? ""]?.label ?? last.reason_code ?? "")}</div></div>
            <div><Eyebrow tone="subtle">{t("Recorded consequence")}</Eyebrow><div className={`mt-1 text-sm font-medium ${last.decision === "ALLOW" && !replay(last) ? "text-allow" : "text-fg-muted"}`}>{conseq(last)}</div><div className="text-[11px] text-fg-subtle">{time(last.ts)}</div></div>
          </div>
        </Card>)}

      <Card title={t("Decisions")} right={<div className="flex gap-1" role="group" aria-label={t("Filter decisions")}>{(["ALL", "ALLOW", "DENY", "REVIEW"] as const).map((x) => <Button key={x} variant={f === x ? "secondary" : "ghost"} onClick={() => setF(x)}>{x === "ALL" ? t("ALL") : x}</Button>)}</div>}>
        {!state ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState title={t("No decisions to show")} hint={t("Run a demonstration from the Command Center or a mission from the Authority Flow page.")} /> :
          <Table caption={t("SENTINEL decisions")} head={["Time", "Source", "Agent", "Decision", "Amount", "Rule and justification", "Consequence"].map((h) => t(h))}>{rows.map((e) => (
            <tr key={e.id}><td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><SourceBadge source={e.source} /></td><td className="px-3 py-2.5 font-mono">{e.agent_id ?? t("unknown")}</td>
              <td className="px-3 py-2.5"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
              <td className="px-3 py-2.5"><div className="font-medium">{t(REASON[e.reason_code ?? ""]?.rule ?? "—")}</div><div className="text-xs text-fg-muted">{t(REASON[e.reason_code ?? ""]?.label ?? e.reason_code ?? "")}</div></td>
              <td className="px-3 py-2.5">{e.decision === "ALLOW" && !replay(e) ? <Chip tone="allow">{conseq(e)}</Chip> : <span className="text-fg-muted">{conseq(e)}</span>}</td></tr>))}</Table>}
      </Card>
    </>
  );
}
