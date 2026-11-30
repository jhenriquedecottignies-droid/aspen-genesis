"use client";
import { useState } from "react";
import { useSession, type Pending, type ReviewResp } from "@/ui/session";
import { useT } from "@/i18n";
import { Button, DecisionBadge, EmptyState, Icon, KV, Mono, Notice, Skeleton, Table, brl, time, REASON } from "@/ui/kit";
import { Disclosure, Hero, Metric, Panel, Pill, Section } from "@/ui/ds";

function Item({ p }: { p: Pending }) {
  const { t } = useT();
  const { decideReview, busy } = useSession(); const [res, setRes] = useState<ReviewResp | null>(null);
  const act = async (d: "approve" | "reject") => setRes(await decideReview(p.id, p.params_digest, d));
  const [now] = useState(() => Date.now());
  const mins = p.review_expires_at ? Math.max(0, Math.round((new Date(p.review_expires_at).getTime() - now) / 60000)) : null;
  return (
    <li>
      <Panel tone={res ? "neutral" : "review"} className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><Pill tone={res ? (res.executed ? "allow" : "deny") : "review"}>{res ? (res.executed ? t("Approved and executed") : t("Not executed")) : t("Waiting for your decision")}</Pill>
              <span className="text-xs text-fg-subtle">{t("requested {time}", { time: time(p.created_at) })}{mins != null && !res ? ` · ${t("expires in ~{mins} min", { mins })}` : ""}</span></div>
            <h3 className="mt-3 text-lg font-semibold tracking-tight">{t("Held: payment of {amount} to {recipient}", { amount: brl(p.amount_cents), recipient: p.recipient_id })}</h3>
            <p className="mt-1 text-sm text-fg-muted">{t("Requested by {agent}", { agent: p.agent_id })}{p.reference ? ` · ${t("Reference")}: ${p.reference}` : ""}</p>
          </div>
          <Metric label={t("Amount")} value={brl(p.amount_cents)} tone="review" />
        </div>
        <dl className="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
          <div><dt className="text-xs font-medium text-fg-subtle">{t("Why it was held")}</dt><dd className="mt-0.5">{t("Above the review threshold (R$ 4,500)")}</dd></div>
          <div><dt className="text-xs font-medium text-fg-subtle">{t("If you decide")}</dt><dd className="mt-0.5">{t("Approve: {amount} is executed (simulated). Reject: nothing is executed.", { amount: brl(p.amount_cents) })}</dd></div>
          <div><dt className="text-xs font-medium text-fg-subtle">{t("Authority available (chain)")}</dt><dd className="mt-0.5 tabular-nums">{brl(p.authority_available_cents)}</dd></div>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="approve" onClick={() => void act("approve")} busy={busy === "r" + p.id} disabled={!!res}><Icon.check />{t("Approve exactly this operation")}</Button>
          <Button variant="reject" onClick={() => void act("reject")} disabled={!!busy || !!res}><Icon.x />{t("Reject")}</Button>
          {res && <div className="text-sm" aria-live="polite">{res.executed ? <><DecisionBadge decision="ALLOW" size="sm" /> {t("Executed (simulated).")}</> : <><DecisionBadge decision="DENY" size="sm" /> {t("Not executed.")}</>} <span className="text-fg-muted">{REASON[res.reason_code] ? t(REASON[res.reason_code].label) : res.reason_code}</span></div>}
        </div>
        <p className="text-xs leading-relaxed text-fg-subtle">{t("Approval is bound to the digest and re-validates identity, mandate chain, revocation, expiry, scope, limits and shared budget before executing.")}</p>
        <Disclosure summary={t("Inspect the exact operation")}>
          <dl><KV k={t("Requesting agent")}><Mono>{p.agent_id}</Mono></KV><KV k={t("Tool · operation")}><Mono>{p.tool ?? "payments.transfer"}</Mono> · {t("transfer")}</KV><KV k={t("Beneficiary")}><Mono>{p.recipient_id}</Mono></KV><KV k={t("Amount")}><b className="text-fg">{brl(p.amount_cents)}</b></KV><KV k={t("Currency")}>{t("BRL (simulated)")}</KV><KV k={t("Reference")}>{p.reference ?? "—"}</KV><KV k={t("Parameter digest")}><Mono>{p.params_digest}</Mono></KV></dl>
        </Disclosure>
      </Panel>
    </li>);
}

export default function Authorization() {
  const { t } = useT();
  const { state } = useSession();
  const n = state?.pending_reviews.length;
  return (
    <>
      <Hero eyebrow={t("ASPEN SENTINEL · Human authorization")} title={t("Approvals")} question={t("Which operations are waiting for a human decision?")}
        right={state ? <Metric label={t("Pending review requests ({n})", { n: n ?? 0 })} value={n ?? 0} tone={n ? "review" : "neutral"} size="lg" /> : undefined} />
      <Section>
        {!state ? <Skeleton className="h-40" /> : state.pending_reviews.length === 0 ? <EmptyState title={t("No pending requests")} hint={t("Run scenario 8 on the Command Center, or ask an agent for a payment above R$ 4,500 and up to R$ 5,000, to create one.")} /> :
          <ul className="space-y-4">{state.pending_reviews.map((p) => <Item key={p.id} p={p} />)}</ul>}
      </Section>
      <div className="mb-10 grid gap-3 md:grid-cols-2">
        <Notice><b>{t("What approval can and cannot do.")}</b> {t("Approving removes only the review threshold. It cannot raise a limit, widen scope, add budget, revive a revoked or expired mandate, or be reused for another operation.")}</Notice>
        <Notice tone="review"><b>{t("Demo limitation.")}</b> {t("In this public no-login demo the \"human\" is whoever holds the session link: there is no strong approver authentication and no separation of duties. This shows the control flow, not production-grade approver identity.")}</Notice></div>
      <Section title={t("Decision history")}>
        {!state || state.review_history.length === 0 ? <EmptyState title={t("No human decisions yet")} /> :
          <Table head={[t("Decided"), t("Agent"), t("Beneficiary"), t("Amount"), t("Outcome"), t("Reason")]}>{state.review_history.map((h) => (
            <tr key={h.action_id}><td className="px-3 py-2 tabular-nums text-fg-subtle">{time(h.decided_at)}</td><td className="px-3 py-2 font-mono">{h.agent_id}</td><td className="px-3 py-2 font-mono">{h.recipient_id}</td><td className="px-3 py-2 tabular-nums">{brl(h.amount_cents)}</td>
              <td className="px-3 py-2"><DecisionBadge decision={h.outcome === "APPROVED_EXECUTED" ? "ALLOW" : "DENY"} size="sm" /> <span className="text-fg-muted">{t(h.outcome.replaceAll("_", " ").toLowerCase())}</span></td><td className="px-3 py-2 text-fg-muted">{REASON[h.reason_code] ? t(REASON[h.reason_code].label) : h.reason_code}</td></tr>))}</Table>}
      </Section>
    </>
  );
}
