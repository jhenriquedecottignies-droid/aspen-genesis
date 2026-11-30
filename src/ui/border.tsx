"use client";
import { useSession, type Ev, type Mandate } from "./session";
import { Chip, DecisionBadge, EmptyState, REASON, SourceBadge, brl } from "./kit";
import Link from "next/link";
import { useT } from "@/i18n";

/**
 * Digital Trust Border: the LATEST real decision shown as one path: where the authority came from, who acted, what was proposed, which rule applied,
 * what was decided and what happened. Every cell is read from recorded state; nothing is animated unless the underlying event changed.
 */
function lineage(id: string | null, ms: Mandate[]) { const out: Mandate[] = []; let cur = ms.find((m) => m.id === id); const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) { seen.add(cur.id); out.unshift(cur); cur = ms.find((m) => m.id === cur!.parent_id); } return out; }

export function TrustBorder() {
  const { t } = useT();
  const { state } = useSession();
  const e: Ev | undefined = state?.events.find((x) => x.kind === "action");
  if (!state || !e) return (
    <EmptyState title={t("The Digital Trust Border is quiet")} hint={t("Nothing has crossed it in this session yet. Start the integrated demonstration to watch authority, an agent's request, the policy, the decision and its consequence appear here.")} action={<Link href="/convergence" className="inline-block rounded-md bg-fg px-3.5 py-2 text-sm font-semibold text-canvas hover:bg-white">{t("Start the integrated demonstration")}</Link>} />);
  const chain = lineage(e.mandate_id, state.mandates); const agent = state.agents.find((a) => a.id === e.agent_id);
  const rule = e.reason_code ? REASON[e.reason_code] : null;
  const conseq = e.decision === "ALLOW" ? ["Executed (simulated)", "text-allow"] : e.decision === "REVIEW" ? ["Held for human review", "text-review"] : ["Not executed", "text-deny"];
  const cells: { k: string; body: React.ReactNode }[] = [
    { k: "Authority", body: <><div className="font-medium">{t("Human authority")}</div><div className="mt-1 text-xs text-fg-muted">{chain.length ? chain.map((m) => m.agent_id).join(" → ") : t("no mandate presented")}</div>{chain[0] && <div className="mt-0.5 text-[11px] text-fg-subtle">{t("root {amount}", { amount: brl(chain[0].cap_cents) })}</div>}</> },
    { k: "Agent", body: <><div className="font-mono text-sm">{e.agent_id ?? t("unknown")}</div><div className="mt-1 flex flex-wrap gap-1.5"><Chip>{t(agent?.kind === "llm" ? "LLM agent" : agent ? "fixture agent" : "unidentified")}</Chip><SourceBadge source={e.source} short /></div></> },
    { k: "Operation", body: <><div className="font-medium tabular-nums">{e.amount_cents != null ? brl(e.amount_cents) : "—"}</div><div className="mt-1 text-xs text-fg-muted">{t("payment request")}</div></> },
    { k: "Policy", body: <><div className="text-sm">{rule ? t(rule.label) : e.reason_code ?? "—"}</div><div className="mt-1 text-xs text-fg-muted">{rule ? t(rule.rule) : undefined}</div></> },
    { k: "Decision", body: <><DecisionBadge decision={e.decision} /><div className="mt-1 text-[11px] text-fg-subtle">{t("by SENTINEL")}</div></> },
    { k: "Consequence", body: <><div className={`font-medium ${conseq[1]}`}>{t(conseq[0])}</div><div className="mt-1 text-xs text-fg-muted">{t(e.decision === "ALLOW" ? "authority consumed along the chain" : "authority preserved")}</div></> },
  ];
  return (
    <div key={e.id} className="reveal">
      <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-6" aria-label={t("Latest decision, from authority to consequence")}>
        {cells.map((c, i) => (<li key={c.k} className="relative bg-surface-1 p-4"><div className="eyebrow text-fg-subtle">{i + 1} · {t(c.k)}</div><div className="mt-2">{c.body}</div>
          {i < cells.length - 1 && <span aria-hidden className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-fg-subtle lg:block">›</span>}</li>))}
      </ol>
      <p className="mt-2 text-[11px] text-fg-subtle">{t("Latest decision in this session (event #{id}).", { id: e.id })} <Link href="/blackbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">{t("Inspect it in BLACKBOX →")}</Link></p>
    </div>);
}
