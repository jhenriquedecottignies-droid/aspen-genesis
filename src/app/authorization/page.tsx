"use client";
import { useState } from "react";
import { useSession, type Pending, type ReviewResp } from "@/ui/session";
import { useT } from "@/i18n";
import { Button, Card, DecisionBadge, EmptyState, Icon, KV, Mono, Notice, PageHeader, Skeleton, Table, brl, time, REASON } from "@/ui/kit";

function Item({ p }: { p: Pending }) {
  const { t } = useT();
  const { decideReview, busy } = useSession(); const [res, setRes] = useState<ReviewResp | null>(null);
  const act = async (d: "approve" | "reject") => setRes(await decideReview(p.id, p.params_digest, d));
  const mins = p.review_expires_at ? Math.max(0, Math.round((new Date(p.review_expires_at).getTime() - Date.now()) / 60000)) : null;
  return (
    <li className="rounded-lg border border-review/40 bg-surface-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3"><div className="flex items-center gap-2"><DecisionBadge decision="REVIEW" /><span className="text-sm font-semibold">{t("Held: payment of {amount} to {recipient}", { amount: brl(p.amount_cents), recipient: p.recipient_id })}</span></div>
        <span className="text-xs text-fg-subtle">{t("requested {time}", { time: time(p.created_at) })}{mins != null ? ` · ${t("expires in ~{mins} min", { mins })}` : ""}</span></div>
      <div className="grid gap-5 p-4 md:grid-cols-5">
        <div className="md:col-span-3"><div className="eyebrow mb-2 text-fg-muted">{t("Exact operation you would authorize")}</div>
          <dl className="rounded-md border border-line bg-canvas px-3 py-1.5"><KV k={t("Requesting agent")}><Mono>{p.agent_id}</Mono></KV><KV k={t("Tool · operation")}><Mono>{p.tool ?? "payments.transfer"}</Mono> · {t("transfer")}</KV><KV k={t("Beneficiary")}><Mono>{p.recipient_id}</Mono></KV><KV k={t("Amount")}><b className="text-fg">{brl(p.amount_cents)}</b></KV><KV k={t("Currency")}>{t("BRL (simulated)")}</KV><KV k={t("Reference")}>{p.reference ?? "—"}</KV><KV k={t("Parameter digest")}><Mono>{p.params_digest.slice(0, 24)}…</Mono></KV></dl></div>
        <div className="md:col-span-2"><div className="eyebrow mb-2 text-fg-muted">{t("Context")}</div>
          <dl className="px-1"><KV k={t("Why it was held")}>{t("Above the review threshold (R$ 4,500)")}</KV><KV k={t("Authority available (chain)")}>{brl(p.authority_available_cents)}</KV></dl>
          <p className="mt-2 text-[11px] leading-relaxed text-fg-subtle">{t("Approval is bound to the digest and re-validates identity, mandate chain, revocation, expiry, scope, limits and shared budget before executing.")}</p></div></div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
        <Button variant="approve" onClick={() => void act("approve")} busy={busy === "r" + p.id} disabled={!!res}><Icon.check />{t("Approve exactly this operation")}</Button>
        <Button variant="reject" onClick={() => void act("reject")} disabled={!!busy || !!res}><Icon.x />{t("Reject")}</Button>
        {res && <div className="text-sm" aria-live="polite">{res.executed ? <><DecisionBadge decision="ALLOW" size="sm" /> {t("Executed (simulated).")}</> : <><DecisionBadge decision="DENY" size="sm" /> {t("Not executed.")}</>} <span className="text-fg-muted">{REASON[res.reason_code] ? t(REASON[res.reason_code].label) : res.reason_code}</span></div>}</div>
    </li>);
}

export default function Authorization() {
  const { t } = useT();
  const { state } = useSession();
  return (
    <>
      <PageHeader eyebrow={t("ASPEN SENTINEL · Human authorization")} title={t("Authorization Center")} subtitle={t("Operations above the review threshold are held here and never execute on their own. A human decision is bound to the exact operation and is re-validated against the live authority chain.")} />
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Notice><b>{t("What approval can and cannot do.")}</b> {t("Approving removes only the review threshold. It cannot raise a limit, widen scope, add budget, revive a revoked or expired mandate, or be reused for another operation.")}</Notice>
        <Notice tone="review"><b>{t("Demo limitation.")}</b> {t("In this public no-login demo the \"human\" is whoever holds the session link: there is no strong approver authentication and no separation of duties. This shows the control flow, not production-grade approver identity.")}</Notice></div>
      <Card title={t("Pending review requests ({n})", { n: state?.pending_reviews.length ?? 0 })} className="mb-5">
        {!state ? <Skeleton className="h-32" /> : state.pending_reviews.length === 0 ? <EmptyState title={t("No pending requests")} hint={t("Run scenario 8 on the Command Center, or ask an agent for a payment above R$ 4,500 and up to R$ 5,000, to create one.")} /> :
          <ul className="space-y-3">{state.pending_reviews.map((p) => <Item key={p.id} p={p} />)}</ul>}
      </Card>
      <Card title={t("Decision history")}>
        {!state || state.review_history.length === 0 ? <EmptyState title={t("No human decisions yet")} /> :
          <Table head={[t("Decided"), t("Agent"), t("Beneficiary"), t("Amount"), t("Outcome"), t("Reason")]}>{state.review_history.map((h) => (
            <tr key={h.action_id}><td className="px-3 py-2 tabular-nums text-fg-subtle">{time(h.decided_at)}</td><td className="px-3 py-2 font-mono">{h.agent_id}</td><td className="px-3 py-2 font-mono">{h.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(h.amount_cents)}</td>
              <td className="px-3 py-2"><DecisionBadge decision={h.outcome === "APPROVED_EXECUTED" ? "ALLOW" : "DENY"} size="sm" /> <span className="text-fg-muted">{t(h.outcome.replaceAll("_", " ").toLowerCase())}</span></td><td className="px-3 py-2 text-fg-muted">{REASON[h.reason_code] ? t(REASON[h.reason_code].label) : h.reason_code}</td></tr>))}</Table>}
      </Card>
    </>
  );
}
