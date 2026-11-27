"use client";
import { useSession } from "@/ui/session";
import { Card, EmptyState, Mono, Notice, PageHeader, Skeleton, Table, brl, time } from "@/ui/kit";

export default function Authorization() {
  const { state } = useSession();
  return (
    <>
      <PageHeader title="Authorization Center" subtitle="Operations above the review threshold are held here. They are never executed automatically." />
      <div className="mb-4"><Notice tone="review"><b>Human approval is not implemented in this build.</b> Requests that need review are listed read-only and stay un-executed. Approving them (bound to the exact parameters, with re-validation of mandate, revocation, expiry and budget) is planned for FLIP 02. Nothing on this page simulates an approval.</Notice></div>
      <Card title="Pending review requests">
        {!state ? <Skeleton className="h-32" /> : state.pending_reviews.length === 0 ? <EmptyState title="No pending requests" hint="Run scenario 8 (human review) from the Command Center scenarios or send a payment above R$ 4,500 and up to R$ 5,000 to see one here." /> :
          <Table caption="Pending reviews" head={["Requested", "Agent", "Operation", "Beneficiary", "Amount", "Parameter digest", "Why held"]}>{state.pending_reviews.map((p) => (
            <tr key={p.id}><td className="px-3 py-2 tabular-nums text-fg-subtle">{time(p.created_at)}</td><td className="px-3 py-2 font-mono">{p.agent_id}</td><td className="px-3 py-2">Payment transfer</td><td className="px-3 py-2 font-mono">{p.recipient_id}</td>
              <td className="px-3 py-2 tabular-nums">{brl(p.amount_cents)}</td><td className="px-3 py-2"><Mono>{p.params_digest.slice(0, 16)}…</Mono></td><td className="px-3 py-2 text-fg-muted">Amount above the review threshold (R$ 4,500)</td></tr>))}</Table>}
      </Card>
    </>
  );
}
