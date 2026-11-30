"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useT } from "@/i18n";
import { useSession, type Ev, type Mandate } from "@/ui/session";
import { Callout, Disclosure, Hero, Metric, MetricRow, Pill, Section } from "@/ui/ds";
import { Button, DecisionBadge, EmptyState, Mono, Skeleton, SourceBadge, Table, brl, time, REASON } from "@/ui/kit";

const RULES = ["Agent identity", "Mandate signature", "Chain integrity", "Revocation", "Validity window", "Scope: tools", "Scope: recipients", "Per-transaction limit", "Shared budget (atomic)", "Idempotency", "Review threshold"];
const SOURCES: [string, string][] = [["real_agent", "Real LLM agents"], ["deterministic_fallback", "Deterministic fallback"], ["deterministic_scenario", "Deterministic scenarios"], ["external", "External API"]];
const SEG = { ALLOW: "bg-allow", REVIEW: "bg-review", DENY: "bg-deny" } as const;
const TOP = 3;

export default function Sentinel() {
  const { t } = useT(); const { state } = useSession(); const [f, setF] = useState<"ALL" | "ALLOW" | "DENY" | "REVIEW">("ALL");
  const acts = useMemo(() => (state?.events ?? []).filter((e) => e.kind === "action"), [state]);
  const mandates = useMemo(() => state?.mandates ?? [], [state]);
  const byRule = useMemo(() => { const m: Record<string, number> = {}; for (const e of acts) if (e.decision !== "ALLOW") { const r = REASON[e.reason_code ?? ""]?.rule ?? "Other"; m[r] = (m[r] ?? 0) + 1; } return m; }, [acts]);
  const replay = (e: { summary: string | null }) => !!e.summary?.startsWith("replayed");
  const allowed = acts.filter((e) => e.decision === "ALLOW" && !replay(e)), denied = acts.filter((e) => e.decision === "DENY"), review = acts.filter((e) => e.decision === "REVIEW");
  const bySrc = (s: string) => acts.filter((e) => e.source === s).length;
  const rows = acts.filter((e) => f === "ALL" || e.decision === f);
  const pending = state?.pending_reviews.length ?? 0;
  const conseq = (e: { decision: string | null; summary: string | null }) => e.decision === "ALLOW" && !replay(e) ? t("Executed (simulated)") : replay(e) ? t("Replay: not executed again") : e.decision === "REVIEW" ? t("Held: not executed") : t("Not executed");
  const mandateOf = (id: string | null) => mandates.find((m) => m.id === id);
  const agentName = (id: string | null) => (id ? state?.agents.find((a) => a.id === id)?.display_name ?? id : t("unknown agent"));
  const rootOf = (m: Mandate | undefined) => { let c = m; while (c?.parent_id) { const p = mandates.find((x) => x.id === c!.parent_id); if (!p) break; c = p; } return c; };
  const reasonText = (e: Ev) => t(REASON[e.reason_code ?? ""]?.label ?? e.reason_code ?? "—");

  /** Shared-budget chains: every action is attributed to the ROOT mandate whose budget it draws on. Chains with a budget denial first. */
  const chains = useMemo(() => {
    const g = new Map<string, Ev[]>();
    for (const e of acts) { if (replay(e) || e.amount_cents == null) continue; const r = rootOf(mandateOf(e.mandate_id)); if (!r) continue; g.set(r.id, [...(g.get(r.id) ?? []), e]); }
    return [...g.entries()].map(([id, evs]) => ({ root: mandates.find((m) => m.id === id)!, evs: evs.slice().sort((a, b) => a.id - b.id) }))
      .filter((c) => c.evs.length >= 2 || c.evs.some((e) => e.reason_code === "BUDGET_EXCEEDED"))
      .sort((a, b) => Number(b.evs.some((e) => e.reason_code === "BUDGET_EXCEEDED")) - Number(a.evs.some((e) => e.reason_code === "BUDGET_EXCEEDED")) || b.evs[b.evs.length - 1].id - a.evs[a.evs.length - 1].id).slice(0, 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acts, mandates]);

  const col = (tone: "allow" | "deny" | "review", title: string, count: number, hint: string, children: React.ReactNode) => (
    <div key={tone} className={`min-w-0 border-t-2 pt-4 ${tone === "allow" ? "border-allow" : tone === "deny" ? "border-deny" : "border-review"}`}>
      <div className="flex items-baseline justify-between gap-2"><h3 className={`text-base font-semibold ${tone === "allow" ? "text-allow" : tone === "deny" ? "text-deny" : "text-review"}`}>{title}</h3><span className="text-2xl font-semibold tabular-nums">{count}</span></div>
      <p className="mt-0.5 text-sm text-fg-subtle">{hint}</p>
      <ul className="mt-3 divide-y divide-line">{children}</ul>
    </div>);
  const none = () => <li className="py-3 text-sm text-fg-subtle">{t("Nothing in this session yet.")}</li>;
  const amount = (e: Ev) => <span className="text-xl font-semibold tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</span>;

  return (
    <>
      <Hero eyebrow={t("ASPEN SENTINEL · Runtime Authorization")} title="SENTINEL" question={t("Can this action happen?")} />
      {!state ? <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div> : (<>
        <MetricRow cols={4}>
          <Metric label={t("Requests at the border")} value={acts.length} />
          <Metric label={t("Authorised")} value={allowed.length} tone={allowed.length ? "allow" : "neutral"} hint={brl(allowed.reduce((a, e) => a + (e.amount_cents ?? 0), 0))} />
          <Metric label={t("Waiting for a human")} value={review.length} tone={review.length ? "review" : "neutral"} hint={t("never executed on their own")} />
          <Metric label={t("Blocked")} value={denied.length} tone={denied.length ? "deny" : "neutral"} hint={t("stopped before execution")} />
        </MetricRow>
        <p className="mt-2 text-xs text-fg-subtle">{t("fail-closed: if SENTINEL fails, the request is denied")} · {t("Counts are this session's real decisions, read from the backend.")}</p>

        {pending > 0 && <div className="mt-8"><Callout tone="review" title={t("{n} waiting for your decision", { n: pending })} action={<Link href="/authorization" className="inline-flex min-h-[40px] items-center rounded-md bg-fg px-3.5 text-sm font-semibold text-canvas hover:bg-white">{t("Decide in Authorization")}</Link>}>{t("These operations are held and will not run until a human approves them.")}</Callout></div>}

        {chains.length > 0 && <div className="mt-10"><Section title={t("Shared budget")} hint={t("Every request in a chain draws on the same root budget, however many agents hold a slice of it.")}>
          <div className="space-y-8">{chains.map(({ root, evs }) => {
            const asked = evs.reduce((a, e) => a + (e.amount_cents ?? 0), 0); const done = evs.filter((e) => e.decision === "ALLOW").reduce((a, e) => a + (e.amount_cents ?? 0), 0);
            const scale = Math.max(root.cap_cents, asked); const over = asked > root.cap_cents;
            return (
              <div key={root.id}>
                <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
                  <Metric label={t("Requested in total")} value={brl(asked)} tone={over ? "deny" : "neutral"} size="lg" />
                  <Metric label={t("Shared budget")} value={brl(root.cap_cents)} size="lg" />
                  <Metric label={t("Authorised")} value={brl(done)} tone="allow" size="lg" />
                </div>
                <div className="relative mt-5" role="img" aria-label={t("{n} requests totalling {asked} against a shared budget of {cap}", { n: evs.length, asked: brl(asked), cap: brl(root.cap_cents) })}>
                  <div className="flex h-5 w-full gap-0.5 overflow-hidden rounded-sm bg-surface-3">{evs.map((e) => <div key={e.id} className={`h-full ${SEG[e.decision as keyof typeof SEG] ?? "bg-fg-subtle"} ${e.decision === "DENY" ? "opacity-70" : ""}`} style={{ width: `${((e.amount_cents ?? 0) / scale) * 100}%` }} />)}</div>
                  <div className="absolute -top-1.5 h-8 w-0.5 bg-fg" style={{ left: `${(root.cap_cents / scale) * 100}%` }} aria-hidden />
                </div>
                <div className="mt-1.5 text-xs text-fg-subtle">{t("The vertical line marks the shared budget.")}</div>
                <ol className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">{evs.map((e) => <li key={e.id} className="inline-flex items-center gap-2"><i aria-hidden className={`h-2.5 w-2.5 rounded-sm ${SEG[e.decision as keyof typeof SEG] ?? "bg-fg-subtle"}`} /><span className="tabular-nums">{brl(e.amount_cents ?? 0)}</span><span className="text-fg-muted">{e.decision === "ALLOW" ? t("authorised") : e.decision === "REVIEW" ? t("held for review") : t("blocked")}</span></li>)}</ol>
              </div>);
          })}</div>
        </Section></div>}

        <div className="mt-10"><Section title={t("Latest decisions")}>
          {acts.length === 0 ? <EmptyState title={t("No decisions to show")} hint={t("Run a demonstration from the Command Center or a mission from the Authority Flow page.")} /> :
            <div className="grid gap-x-8 gap-y-10 lg:grid-cols-3">
              {col("allow", t("Authorised"), allowed.length, t("Operation authorised. Execution is recorded separately."), <>
                {allowed.length === 0 ? none() : allowed.slice(0, TOP).map((e) => { const m = mandateOf(e.mandate_id); return (
                  <li key={e.id} className="py-3">{amount(e)}<div className="mt-0.5 text-sm">{agentName(e.agent_id)}</div>
                    <div className="mt-1 text-sm text-fg-muted">{t("Authority used: {label}", { label: m?.label ?? t("authority") })}</div>
                    <div className="mt-1 text-sm text-allow">{t("Observed: {consequence}", { consequence: conseq(e) })}</div></li>); })}
              </>)}
              {col("review", t("Waiting for a human"), review.length, t("Held. Nothing runs until a person decides."), <>
                {review.length === 0 ? none() : review.slice(0, TOP).map((e) => (
                  <li key={e.id} className="py-3">{amount(e)}<div className="mt-0.5 text-sm">{agentName(e.agent_id)}</div>
                    <div className="mt-1 text-sm text-fg-muted">{reasonText(e)}</div><div className="mt-1 text-sm text-review">{conseq(e)}</div></li>))}
                {review.length > 0 && <li className="py-3"><Link href="/authorization" className="inline-flex min-h-[32px] items-center text-sm text-accent-fg hover:underline">{t("Next: decide in Authorization")}</Link></li>}
              </>)}
              {col("deny", t("Blocked"), denied.length, t("Stopped at the border. The action did not run."), <>
                {denied.length === 0 ? none() : denied.slice(0, TOP).map((e) => (
                  <li key={e.id} className="py-3">{amount(e)}<div className="mt-0.5 text-sm">{agentName(e.agent_id)}</div>
                    <div className="mt-1 text-sm text-fg">{reasonText(e)}</div><div className="mt-1 text-sm text-deny">{conseq(e)}</div>
                    <div className="mt-1"><Mono>{e.reason_code ?? "—"}</Mono></div></li>))}
              </>)}
            </div>}
        </Section></div>

        <div className="mb-8"><Disclosure summary={t("How the border checks a request, in order")}>
          <ol className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">{RULES.map((r, i) => (<li key={r} className="flex items-center justify-between gap-2"><span className="text-fg-muted"><span className="mr-2 font-mono text-xs text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>{t(r)}</span>
            {byRule[r] ? <Pill tone="deny">{t("{n} stopped", { n: byRule[r] })}</Pill> : null}</li>))}</ol>
          <div className="mt-5 border-t border-line pt-4"><div className="mb-2 text-xs font-medium text-fg-subtle">{t("Where requests came from")}</div>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-1 text-sm sm:grid-cols-2">{SOURCES.map(([k, l]) => (<li key={k} className="flex items-center justify-between"><span className="text-fg-muted">{t(l)}</span><span className="font-semibold tabular-nums">{bySrc(k)}</span></li>))}</ul></div>
        </Disclosure></div>

        <Section title={t("Decisions")} hint={t("Full history, for investigation.")} right={<div className="flex flex-wrap gap-1" role="group" aria-label={t("Filter decisions")}>{(["ALL", "ALLOW", "DENY", "REVIEW"] as const).map((x) => <Button key={x} variant={f === x ? "secondary" : "ghost"} onClick={() => setF(x)}>{x === "ALL" ? t("ALL") : x}</Button>)}</div>}>
          {rows.length === 0 ? <EmptyState title={t("No decisions to show")} hint={t("Run a demonstration from the Command Center or a mission from the Authority Flow page.")} /> :
            <Table caption={t("SENTINEL decisions")} head={["Time", "Source", "Agent", "Decision", "Amount", "Rule and justification", "Consequence"].map((h) => t(h))}>{rows.map((e) => (
              <tr key={e.id}><td className="px-3 py-2.5 tabular-nums text-fg-subtle">{time(e.ts)}</td><td className="px-3 py-2.5"><SourceBadge source={e.source} /></td><td className="px-3 py-2.5 font-mono">{e.agent_id ?? t("unknown")}</td>
                <td className="px-3 py-2.5"><DecisionBadge decision={e.decision} size="sm" /></td><td className="px-3 py-2.5 tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</td>
                <td className="px-3 py-2.5"><div className="font-medium">{t(REASON[e.reason_code ?? ""]?.rule ?? "—")}</div><div className="text-xs text-fg-muted">{reasonText(e)}</div>{e.reason_code && <div className="mt-0.5"><Mono>{e.reason_code}</Mono></div>}</td>
                <td className="px-3 py-2.5">{e.decision === "ALLOW" && !replay(e) ? <Pill tone="allow">{conseq(e)}</Pill> : <span className="text-fg-muted">{conseq(e)}</span>}</td></tr>))}</Table>}
        </Section>
      </>)}
    </>
  );
}
