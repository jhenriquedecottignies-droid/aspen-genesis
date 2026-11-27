"use client";
import { useState } from "react";
import { useSession, type Pending, type ReviewResp } from "@/ui/session";
import { Button, Card, DecisionBadge, EmptyState, KV, Mono, Notice, PageHeader, Skeleton, Table, brl, time, REASON } from "@/ui/kit";

function Item({ p }: { p: Pending }) {
  const { decideReview, busy } = useSession(); const [res, setRes] = useState<ReviewResp | null>(null);
  const act = async (d: "approve" | "reject") => setRes(await decideReview(p.id, p.params_digest, d));
  const mins = p.review_expires_at ? Math.max(0, Math.round((new Date(p.review_expires_at).getTime() - Date.now()) / 60000)) : null;
  return (
    <li className="rounded-lg border border-review/30 bg-surface-2 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><DecisionBadge decision="REVIEW" /><span className="text-sm font-medium">Payment of {brl(p.amount_cents)} to {p.recipient_id}</span></div>
        <span className="text-xs text-fg-subtle">requested {time(p.created_at)}{mins != null ? ` · expires in ~${mins} min` : ""}</span></div>
      <dl className="grid gap-x-8 sm:grid-cols-2"><div><KV k="Requesting agent"><Mono>{p.agent_id}</Mono></KV><KV k="Operation">{p.tool ?? "payments.transfer"} · transfer</KV><KV k="Beneficiary"><Mono>{p.recipient_id}</Mono></KV><KV k="Amount">{brl(p.amount_cents)}</KV><KV k="Reference">{p.reference ?? "—"}</KV></div>
        <div><KV k="Authority available (chain)">{brl(p.authority_available_cents)}</KV><KV k="Why it was held">Amount above the review threshold (R$ 4,500)</KV><KV k="Parameter digest"><Mono>{p.params_digest.slice(0, 20)}…</Mono></KV></div></dl>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Button onClick={() => void act("approve")} busy={busy === "r" + p.id} disabled={!!res}>Approve exactly this operation</Button>
        <Button variant="secondary" onClick={() => void act("reject")} disabled={!!busy || !!res}>Reject</Button>
        <span className="text-[11px] text-fg-subtle">Approval is bound to the digest above and re-validates identity, mandate chain, revocation, expiry, scope, limits and shared budget before executing.</span></div>
      {res && <div className="mt-2 text-sm" aria-live="polite">{res.executed ? <><DecisionBadge decision="ALLOW" size="sm" /> Executed (simulated).</> : <><DecisionBadge decision="DENY" size="sm" /> Not executed.</>} <span className="text-fg-muted">{REASON[res.reason_code]?.label ?? res.reason_code}</span></div>}
    </li>);
}

export default function Authorization() {
  const { state } = useSession();
  return (
    <>
      <PageHeader title="Authorization Center" subtitle="Operations above the review threshold are held here and never execute on their own. A human decision is bound to the exact operation and is re-validated against the live authority chain." />
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Notice><b>What approval can and cannot do.</b> Approving removes only the review threshold. It cannot raise a limit, widen scope, add budget, revive a revoked or expired mandate, or be reused for another operation.</Notice>
        <Notice tone="review"><b>Demo limitation.</b> In this public no-login demo the &quot;human&quot; is whoever holds the session link: there is no strong approver authentication and no separation of duties. This shows the control flow, not production-grade approver identity.</Notice></div>
      <Card title={`Pending review requests (${state?.pending_reviews.length ?? 0})`} className="mb-5">
        {!state ? <Skeleton className="h-32" /> : state.pending_reviews.length === 0 ? <EmptyState title="No pending requests" hint="Run scenario 8 on the Command Center, or ask an agent for a payment above R$ 4,500 and up to R$ 5,000, to create one." /> :
          <ul className="space-y-3">{state.pending_reviews.map((p) => <Item key={p.id} p={p} />)}</ul>}
      </Card>
      <Card title="Decision history">
        {!state || state.review_history.length === 0 ? <EmptyState title="No human decisions yet" /> :
          <Table head={["Decided", "Agent", "Beneficiary", "Amount", "Outcome", "Reason"]}>{state.review_history.map((h) => (
            <tr key={h.action_id}><td className="px-3 py-2 tabular-nums text-fg-subtle">{time(h.decided_at)}</td><td className="px-3 py-2 font-mono">{h.agent_id}</td><td className="px-3 py-2 font-mono">{h.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(h.amount_cents)}</td>
              <td className="px-3 py-2"><DecisionBadge decision={h.outcome === "APPROVED_EXECUTED" ? "ALLOW" : "DENY"} size="sm" /> <span className="text-fg-muted">{h.outcome.replaceAll("_", " ").toLowerCase()}</span></td><td className="px-3 py-2 text-fg-muted">{REASON[h.reason_code]?.label ?? h.reason_code}</td></tr>))}</Table>}
      </Card>
    </>
  );
}
