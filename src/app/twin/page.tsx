"use client";
/**
 * Digital Risk Twin V0.1 (/twin): deterministic, read-only exposure analysis of the current session snapshot.
 * Reads useSession().state only. Never calls an API, never changes a mandate. Simulations run on a deep copy (src/twin/whatif.ts).
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT, tr, currentLocale } from "@/i18n";
import { useSession } from "@/ui/session";
import { Callout, Disclosure, Drawer, Hero, Metric, MetricRow, Pill, Section, Panel, type Tone } from "@/ui/ds";
import { Button, EmptyState, Mono, Skeleton, brl, shortId } from "@/ui/kit";
import { analyse, blastRadius, cloneSnapshot, simulate, type Aggregate, type MandateNode, type Money, type Simulation, type Status, type TwinAnalysis, type TwinSnapshot, type UnavailableReason, type WhatIf, type WhatIfError } from "@/twin";

type Tab = "overview" | "graph" | "whatif";
type Insp = { kind: "mandate" | "agent" | "human"; id: string } | null;

const STATUS: Record<Status, { tone: Tone; glyph: string; label: () => string }> = {
  active: { tone: "allow", glyph: "●", label: () => tr("Active") },
  expired: { tone: "review", glyph: "◷", label: () => tr("Expired") },
  revoked: { tone: "deny", glyph: "✕", label: () => tr("Revoked") },
  unknown: { tone: "neutral", glyph: "?", label: () => tr("Unknown") },
  unreachable: { tone: "neutral", glyph: "⊘", label: () => tr("Unreachable (simulated)") },
};
const REASON: Record<UnavailableReason, () => string> = {
  INVALID_AMOUNT: () => tr("An amount is missing or invalid."),
  UNKNOWN_STATUS: () => tr("Revocation or expiry cannot be established."),
  MISSING_ANCESTOR: () => tr("A parent mandate is not in this session snapshot."),
  CYCLE: () => tr("The delegation chain is inconsistent."),
  INVALID_SCOPE: () => tr("Tools or recipients are missing or invalid."),
  NO_DATA: () => tr("No data."),
};
const WERR: Record<WhatIfError, () => string> = {
  UNKNOWN_MANDATE: () => tr("Choose a mandate."),
  INVALID_AMOUNT: () => tr("Enter an amount in reais, for example 1500 or 1500,50."),
  NOT_A_REDUCTION: () => tr("The new limit must be lower than the current limit."),
  ALREADY_REVOKED: () => tr("This mandate is already revoked."),
  IS_ROOT: () => tr("A root mandate has no delegation relation to remove."),
};

const StatusPill = ({ s }: { s: Status }) => <Pill tone={STATUS[s].tone} dot={false}><span aria-hidden>{STATUS[s].glyph}</span>{STATUS[s].label()}</Pill>;
const fm = (m: Money) => (m.ok ? brl(m.cents) : tr("Unavailable"));
const when = (iso: string | null) => (iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso).toLocaleString(currentLocale() === "en-US" ? "en-GB" : currentLocale(), { dateStyle: "short", timeStyle: "short" }) : tr("Unknown"));
/** "1500", "1.500,50", "1500.5" → integer cents; null if not a valid non-negative amount. */
function toCents(input: string): number | null {
  const s = input.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  const m = /^(\d{1,3}(?:[.,]\d{3})*|\d+)(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const int = Number(m[1].replace(/[.,]/g, "")); const frac = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  const c = int * 100 + frac; return Number.isSafeInteger(c) ? c : null;
}

export default function Twin() {
  const { state, loading } = useSession(); const { t } = useT();
  const [tab, setTab] = useState<Tab>("overview");
  const [insp, setInsp] = useState<Insp>(null);
  // Evaluation instant: taken when a new snapshot arrives (the session refreshes about every 3 s); expiry is relative to it.
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => { const id = setTimeout(() => setAt(Date.now()), 0); return () => clearTimeout(id); }, [state]);
  const a = useMemo(() => (state && at !== null ? analyse(state, at) : null), [state, at]);
  const close = useCallback(() => setInsp(null), []);

  const name = (aid: string) => a?.agents.find((x) => x.id === aid)?.display_name ?? aid;
  const mlabel = (id: string) => { const n = a?.nodes[id]; return n ? (n.label ?? t("Mandate {id}", { id: shortId(id) })) : id; };

  const tabs: { k: Tab; label: string }[] = [{ k: "overview", label: t("Overview") }, { k: "graph", label: t("Authority graph") }, { k: "whatif", label: t("What-if analysis") }];
  const onTabKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length; setTab(tabs[n].k);
    document.getElementById(`twin-tab-${tabs[n].k}`)?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Hero eyebrow={t("Digital Risk Twin · V0.1")} title={t("Exposure analysis")} question={t("How much authority is still open in this session, and what would change if you restricted it?")}
        right={<Pill tone="accent">{t("Deterministic · read-only")}</Pill>} />

      {!a ? (loading || !state ? <Skeleton className="h-48" /> : null) : a.empty ? (
        <EmptyState title={t("No authority in this session yet")} hint={t("The Twin analyses the mandates of your current session. Run the integrated demonstration to create authority, then come back here.")}
          action={<Link href="/convergence" className="inline-flex min-h-[36px] items-center rounded-md bg-fg px-3.5 py-2 text-sm font-semibold text-canvas hover:bg-white">{t("Open the integrated demo")}</Link>} />
      ) : (<>
        <div role="tablist" aria-label={t("Digital Risk Twin views")} className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
          {tabs.map((x, i) => (
            <button key={x.k} id={`twin-tab-${x.k}`} role="tab" type="button" aria-selected={tab === x.k} aria-controls={`twin-panel-${x.k}`} tabIndex={tab === x.k ? 0 : -1}
              onClick={() => setTab(x.k)} onKeyDown={(e) => onTabKey(e, i)}
              className={`-mb-px min-h-[40px] shrink-0 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition ${tab === x.k ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}>{x.label}</button>))}
        </div>
        <div role="tabpanel" id={`twin-panel-${tab}`} aria-labelledby={`twin-tab-${tab}`}>
          {tab === "overview" && <Overview a={a} name={name} mlabel={mlabel} />}
          {tab === "graph" && <Graph a={a} name={name} mlabel={mlabel} open={setInsp} />}
          {tab === "whatif" && state && <WhatIfPanel snap={state} at={a.at} name={name} />}
        </div>
      </>)}

      <footer className="mt-12">
        <Callout tone="accent" title={t("Analysis, not prediction")}>
          {t("Digital Risk Twin V0.1 is a deterministic analysis of the authorised limits in your current session. It is not a prediction, it is not probabilistic and it is not a loss estimate. It grants no permission and changes nothing.")}
        </Callout>
      </footer>

      {a && insp && <Inspector a={a} insp={insp} onClose={close} name={name} mlabel={mlabel} />}
    </div>);
}

/* ---------------- Overview ---------------- */
function PartialHint({ g }: { g: Aggregate }) {
  const { t } = useT();
  return g.partial ? <span className="text-review">{t("Partial: {n} mandate chain(s) excluded because data is missing", { n: g.excluded.length })}</span> : null;
}
function Overview({ a, name, mlabel }: { a: TwinAnalysis; name: (id: string) => string; mlabel: (id: string) => string }) {
  const { t } = useT(); const [all, setAll] = useState(false);
  const roots = a.roots.slice().reverse(); const shown = all ? roots : roots.slice(0, 4);
  const T = a.totals, E = a.effects;
  return (<>
    <Section>
      <Metric size="lg" label={t("Remaining exposure")} tone="accent" value={brl(T.exposure.cents)} hint={<PartialHint g={T.exposure} />} />
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-muted">{t("The most that active mandates could still authorise today, with every shared budget counted once.")}</p>
    </Section>
    <Section>
      <MetricRow cols={3}>
        <Metric label={t("Authority granted")} value={brl(T.granted.cents)} hint={T.granted.partial ? <PartialHint g={T.granted} /> : t("Sum of root mandates")} />
        <Metric label={t("Consumed")} value={brl(T.consumed.cents)} hint={T.consumed.partial ? <PartialHint g={T.consumed} /> : t("Recorded by SENTINEL")} />
        <Metric label={t("Agents with active authority")} value={T.agents_with_authority} hint={t("of {n} agents", { n: a.agents.length })} />
      </MetricRow>
    </Section>

    {E.consistent === false && (
      <div className="mb-8"><Callout tone="deny" title={t("Consumption does not match confirmed executions")}>
        {t("Root mandates record {consumed} consumed, executions record {executed}. Treat the figures on this page with caution.", { consumed: brl(T.consumed.cents), executed: E.executed.ok ? brl(E.executed.cents) : t("Unavailable") })}
      </Callout></div>)}
    {a.orphans.length > 0 && (
      <div className="mb-8"><Callout tone="review" title={t("Some authority cannot be analysed")}>{t("{n} mandate(s) reference a parent that is not in this snapshot. They are excluded from the totals, never counted as zero.", { n: a.orphans.length })}</Callout></div>)}

    <Section title={t("Authority by root mandate")} hint={t("Each root is an independent budget granted by the human authority.")}>
      <ul className="divide-y divide-line">{shown.map((r) => {
        const g = r.granted.ok ? r.granted.cents : 0, c = r.consumed.ok ? Math.min(r.consumed.cents, g) : 0; const pct = g ? (c / g) * 100 : 0;
        return (<li key={r.id} className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><div className="font-medium">{mlabel(r.id)}</div><div className="text-xs text-fg-subtle">{t("held by {agent}", { agent: name(r.agent_id) })}</div></div><StatusPill s={r.status} /></div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden><div className="h-full bg-fg-muted" style={{ width: `${pct}%` }} /></div>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
            <div><dt className="sr-only">{t("Authority granted")}</dt><dd className="text-fg-muted">{t("Granted {amount}", { amount: fm(r.granted) })}</dd></div>
            <div><dt className="sr-only">{t("Consumed")}</dt><dd className="text-fg-muted">{t("Consumed {amount}", { amount: fm(r.consumed) })}</dd></div>
            <div><dt className="sr-only">{t("Remaining exposure")}</dt><dd className="font-semibold">{t("Open {amount}", { amount: fm(r.exposure) })}</dd></div>
          </dl>
        </li>); })}</ul>
      {roots.length > 4 && <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 min-h-[32px] rounded-md px-2 text-sm text-accent-fg hover:bg-surface-2">{all ? t("Show fewer") : t("Show all {n} roots", { n: roots.length })}</button>}
    </Section>

    {T.pending_count > 0 && <p className="mb-8 text-sm text-fg-muted">{t("{n} operation(s) totalling {amount} are waiting for human review. They are not consumed yet; an approval would draw on the remaining exposure.", { n: T.pending_count, amount: brl(T.pending_cents) })}</p>}

    <Disclosure summary={t("What these numbers are, and are not")}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        {[
          [t("Authorised limit"), t("The cap a human granted on a mandate. Delegated caps are carved from the same root budget and are never added to it.")],
          [t("Consumed"), t("What SENTINEL has debited. Every allowed operation is debited on the mandate and on each ancestor.")],
          [t("Remaining exposure"), t("What active mandates could still authorise: the smallest remaining budget along each chain, shared budgets counted once.")],
          [t("Blocked operations"), E.blocked_in_window.count ? t("{n} denied operation(s) in the latest events loaded with this session (not the full history).", { n: E.blocked_in_window.count }) : t("None in the latest events loaded with this session (not the full history).")],
          [t("Confirmed effects"), E.executed.ok ? t("{n} simulated execution(s) totalling {amount}.", { n: E.executed.count, amount: brl(E.executed.cents) }) : t("Unavailable")],
          [t("Financial loss and preserved value"), t("Not modelled. The Twin knows authorised limits, not losses, and remaining authority is not value that was saved.")],
        ].map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="mt-0.5 text-fg-muted">{v}</dd></div>)}
      </dl>
      <p className="mt-4 text-xs text-fg-subtle">{t("Evaluated at {time} against your browser clock. SENTINEL uses the server clock.", { time: when(new Date(a.at).toISOString()) })}</p>
    </Disclosure>
  </>);
}

/* ---------------- Authority graph ---------------- */
function Graph({ a, name, mlabel, open }: { a: TwinAnalysis; name: (id: string) => string; mlabel: (id: string) => string; open: (i: Insp) => void }) {
  const { t } = useT(); const [all, setAll] = useState(false);
  const tops = [...a.roots.map((r) => r.id), ...a.orphans].reverse();
  const shown = all ? tops : tops.slice(0, 3);
  const Node = ({ id }: { id: string }) => {
    const n = a.nodes[id];
    return (<li className="relative mt-3 pl-5 before:absolute before:left-0 before:top-6 before:h-px before:w-4 before:bg-line-strong">
      <button type="button" onClick={() => open({ kind: "mandate", id })} className={`flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-left transition hover:bg-surface-2 ${n.status === "active" ? "border-line bg-surface-1" : "border-dashed border-line-strong bg-transparent"}`}>
        <span className="min-w-0"><span className="block font-medium">{name(n.agent_id)}</span><span className="block text-xs text-fg-subtle">{n.parent_id ? t("Delegated mandate") : t("Root mandate")} · {mlabel(id)}</span></span>
        <span className="flex flex-wrap items-center gap-3"><span className="text-sm tabular-nums"><span className="font-semibold">{fm(n.chain_remaining)}</span> <span className="text-fg-subtle">{t("open of {cap}", { cap: fm(n.cap) })}</span></span><StatusPill s={n.status} /></span>
      </button>
      {n.children.length > 0 && <ul className="ml-4 border-l border-line-strong">{n.children.map((c) => <Node key={c} id={c} />)}</ul>}
    </li>);
  };
  return (<>
    <Section title={t("Who holds authority")} hint={t("From the human origin to each agent. Select any entity to see its numbers and reach.")}>
      <button type="button" onClick={() => open({ kind: "human", id: "human" })} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent-soft px-4 py-3 text-left hover:brightness-125">
        <span><span className="block font-semibold text-accent-fg">{t("Human authority")}</span><span className="block text-xs text-fg-muted">{t("Origin of every root mandate in this session")}</span></span>
        <span className="text-sm tabular-nums"><span className="font-semibold">{brl(a.totals.exposure.cents)}</span> <span className="text-fg-subtle">{t("open")}</span></span>
      </button>
      <ul className="ml-4 border-l border-line-strong">{shown.map((id) => <Node key={id} id={id} />)}</ul>
      {tops.length > 3 && <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 min-h-[32px] rounded-md px-2 text-sm text-accent-fg hover:bg-surface-2">{all ? t("Show fewer") : t("Show all {n} roots", { n: tops.length })}</button>}
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-fg-subtle" aria-label={t("Legend")}>{(["active", "expired", "revoked", "unknown"] as Status[]).map((s) => <span key={s}><StatusPill s={s} /></span>)}<span>{t("Dashed outline: no authority now")}</span></p>
    </Section>
    <Section title={t("Agents")} hint={t("What each agent could still authorise today. Agents sharing a budget are not added together.")}>
      <ul className="divide-y divide-line">{a.agents.map((ag) => (
        <li key={ag.id}><button type="button" onClick={() => open({ kind: "agent", id: ag.id })} className="flex min-h-[48px] w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-surface-1">
          <span className="min-w-0"><span className="block font-medium">{ag.display_name}</span><span className="block text-xs text-fg-subtle">{t("{n} active of {m} mandate(s)", { n: ag.active_mandate_ids.length, m: ag.mandate_ids.length })}</span></span>
          <span className="text-sm tabular-nums">{ag.can_authorise ? <span className="font-semibold">{brl(ag.exposure.cents)}</span> : <span className="text-fg-muted">{ag.exposure.partial ? t("Unavailable") : t("No active authority")}</span>}{ag.exposure.partial && ag.can_authorise && <span className="ml-2 text-review">{t("partial")}</span>}</span>
        </button></li>))}</ul>
    </Section>
  </>);
}

/* ---------------- Drawer (INSPECT) ---------------- */
function Row({ k, children }: { k: string; children: ReactNode }) {
  return <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 text-sm last:border-0"><dt className="text-fg-muted">{k}</dt><dd className="text-right font-medium tabular-nums">{children}</dd></div>;
}
function bindingText(n: MandateNode, mlabel: (id: string) => string): string {
  const c = n.binding_id ?? n.status_cause; const l = c ? mlabel(c) : "";
  switch (n.binding) {
    case "own_cap": return tr("Bound by its own remaining budget.");
    case "ancestor_budget": return tr("Bound by the shared budget of {label}.", { label: l });
    case "no_scope": return tr("No tool or recipient in scope: nothing can be authorised.");
    case "inactive": return n.status === "revoked" ? tr("No authority: {label} is revoked.", { label: l }) : n.status === "expired" ? tr("No authority: {label} has expired.", { label: l }) : tr("No authority: the delegation above {label} was removed in the simulation.", { label: l });
    default: return n.unavailable.length ? REASON[n.unavailable[0]]() : tr("Cannot be established.");
  }
}
function Inspector({ a, insp, onClose, name, mlabel }: { a: TwinAnalysis; insp: NonNullable<Insp>; onClose: () => void; name: (id: string) => string; mlabel: (id: string) => string }) {
  const { t } = useT(); const br = blastRadius(a, insp); const n = insp.kind === "mandate" ? a.nodes[insp.id] : undefined;
  const ag = insp.kind === "agent" ? a.agents.find((x) => x.id === insp.id) : undefined;
  const title = n ? name(n.agent_id) : ag ? ag.display_name : t("Human authority");
  const subtitle = n ? mlabel(n.id) : ag ? t("Agent {id}", { id: ag.id }) : t("Origin of every root mandate in this session");
  return (
    <Drawer open onClose={onClose} title={title} subtitle={subtitle}>
      {n && (<>
        <div className="mb-4 flex flex-wrap items-center gap-2"><StatusPill s={n.status} />{n.parent_id ? <Pill tone="accent">{t("Delegated mandate")}</Pill> : <Pill tone="accent">{t("Root mandate")}</Pill>}</div>
        <Metric label={t("Remaining exposure through this mandate")} value={fm(n.chain_remaining)} hint={bindingText(n, mlabel)} />
        <dl className="mt-5">
          <Row k={t("Authorised limit")}>{fm(n.cap)}</Row>
          <Row k={t("Consumed")}>{fm(n.consumed)}</Row>
          {n.children.length > 0 && <p className="py-1 text-xs text-fg-subtle">{t("Includes what its delegated mandates consumed.")}</p>}
          <Row k={t("Largest single operation now")}>{fm(n.max_single)}</Row>
          <Row k={t("Largest single operation without human review")}>{fm(n.max_single_without_review)}</Row>
          <Row k={t("Per transaction")}>{fm(n.per_tx)}</Row>
          <Row k={t("Review above")}>{fm(n.review_above)}</Row>
          <Row k={t("Valid until")}>{when(n.expires_at)}</Row>
          {n.pending_count > 0 && <Row k={t("Waiting for human review")}>{brl(n.pending_cents)}</Row>}
        </dl>
        {n.over_cap_cents > 0 && <p className="mt-3 text-sm text-review">{t("Already consumed {amount} above the limit.", { amount: brl(n.over_cap_cents) })}</p>}
        {n.scope_anomaly && <p className="mt-3 text-sm text-deny">{t("Its scope is wider than an ancestor's scope. Delegation should prevent this.")}</p>}
      </>)}
      {ag && <Metric label={t("What this agent could still authorise")} value={ag.exposure.partial && !ag.can_authorise ? t("Unavailable") : brl(ag.exposure.cents)} hint={ag.exposure.partial ? t("Partial: {n} mandate chain(s) excluded because data is missing", { n: ag.exposure.excluded.length }) : t("Shared budgets counted once; independent roots added.")} />}

      <div className="mt-6">
        <h3 className="text-sm font-semibold">{t("Reach of authority")}</h3>
        <p className="mt-0.5 text-xs text-fg-subtle">{t("Everything this entity holds or delegated, directly or further down. This is reach, not a compromise or attack model.")}</p>
        <dl className="mt-3">
          <Row k={t("Exposure within reach")}>{brl(br.exposure.cents)}{br.exposure.partial && <span className="ml-1 text-review">({t("partial")})</span>}</Row>
          <Row k={t("Mandates")}>{t("{n} active of {m}", { n: br.active_mandates.length, m: br.mandates.length })}</Row>
          <Row k={t("Agents")}>{br.agents.map(name).join(", ") || "—"}</Row>
          <Row k={t("Tools")}>{br.tools.join(", ") || "—"}</Row>
          <Row k={t("Recipients")}>{br.recipients.join(", ") || "—"}</Row>
        </dl>
      </div>

      {n && <div className="mt-6"><Disclosure summary={t("Technical details")}>
        <dl className="space-y-2 text-xs">
          <div><dt className="text-fg-subtle">{t("Mandate id")}</dt><dd><Mono>{n.id}</Mono></dd></div>
          <div><dt className="text-fg-subtle">{t("Parent")}</dt><dd><Mono>{n.parent_id ?? "—"}</Mono></dd></div>
          <div><dt className="text-fg-subtle">{t("Fingerprint")}</dt><dd><Mono>{n.fingerprint ?? "—"}</Mono> {n.alg && <span className="text-fg-subtle">{n.alg}</span>}</dd></div>
          <div><dt className="text-fg-subtle">{t("Authority path")}</dt><dd className="break-all"><Mono>{n.path.length ? n.path.map((p) => shortId(p)).join(" → ") : t("Unavailable")}</Mono></dd></div>
          <div><dt className="text-fg-subtle">{t("Tools")}</dt><dd><Mono>{n.tools.join(", ") || "—"}</Mono></dd></div>
          <div><dt className="text-fg-subtle">{t("Recipients")}</dt><dd><Mono>{n.recipients.join(", ") || "—"}</Mono></dd></div>
        </dl>
        <p className="mt-3 text-xs text-fg-subtle">{t("Figures come from the session snapshot. The Twin cannot verify signatures; SENTINEL verifies them on every operation.")}</p>
      </Disclosure></div>}
    </Drawer>);
}

/* ---------------- What-if ---------------- */
function WhatIfPanel({ snap, at, name }: { snap: TwinSnapshot; at: number; name: (id: string) => string }) {
  const { t } = useT();
  const [kind, setKind] = useState<WhatIf["kind"]>("revoke"); const [target, setTarget] = useState(""); const [value, setValue] = useState("");
  const [res, setRes] = useState<{ sim: Simulation; frozenAt: number } | null>(null); const [err, setErr] = useState<string | null>(null);
  const cur = useMemo(() => analyse(snap, at), [snap, at]);
  const options = cur.order.filter((id) => { const n = cur.nodes[id]; return kind === "detach" ? n.parent_id !== null : kind === "revoke" ? n.own_status !== "revoked" : n.cap.ok && n.cap.cents > 0; });
  const lbl = (id: string, an: TwinAnalysis = cur) => { const n = an.nodes[id]; return `${name(n.agent_id)} · ${n.label ?? shortId(id)}`; };

  const run = () => {
    setErr(null);
    if (!target) { setErr(WERR.UNKNOWN_MANDATE()); return; }
    let w: WhatIf;
    if (kind === "lower_cap") { const c = toCents(value); if (c === null) { setErr(WERR.INVALID_AMOUNT()); return; } w = { kind, mandate_id: target, cap_cents: c }; }
    else w = { kind, mandate_id: target };
    const frozen = cloneSnapshot(snap);                                 // the simulation is pinned to this copy; live refreshes do not alter it
    const r = simulate(frozen, w, at);
    if (!r.ok) { setErr(WERR[r.error]()); setRes(null); return; }
    setRes({ sim: r.sim, frozenAt: at });
  };
  const reset = () => { setRes(null); setErr(null); setTarget(""); setValue(""); };
  const field = "mt-1 block min-h-[40px] w-full rounded-md border border-line-strong bg-surface-2 px-3 text-sm text-fg";
  const ACTIONS: { k: WhatIf["kind"]; label: string }[] = [{ k: "revoke", label: t("Revoke a mandate") }, { k: "lower_cap", label: t("Lower a financial limit") }, { k: "detach", label: t("Remove a delegation") }];

  return (<>
    <Section title={t("Test a restriction before you make it")} hint={t("Nothing here touches the session: the change is applied to a copy, and Reset discards it.")}>
      <Panel>
        <div className="grid gap-4 md:grid-cols-[1fr_2fr_1fr]">
          <label className="block text-sm"><span className="text-fg-muted">{t("Action")}</span>
            <select className={field} value={kind} onChange={(e) => { setKind(e.target.value as WhatIf["kind"]); setTarget(""); setRes(null); setErr(null); }}>{ACTIONS.map((x) => <option key={x.k} value={x.k}>{x.label}</option>)}</select></label>
          <label className="block min-w-0 text-sm"><span className="text-fg-muted">{t("Mandate")}</span>
            <select className={field} value={target} onChange={(e) => setTarget(e.target.value)}><option value="">{t("Choose a mandate")}</option>{options.map((id) => <option key={id} value={id}>{lbl(id)}</option>)}</select></label>
          {kind === "lower_cap" && <label className="block text-sm"><span className="text-fg-muted">{t("New limit (R$)")}</span>
            <input className={field} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("for example 1500")} /></label>}
        </div>
        {kind === "lower_cap" && target && cur.nodes[target] && <p className="mt-3 text-xs text-fg-subtle">{t("Current limit {cap}, already consumed {consumed}.", { cap: fm(cur.nodes[target].cap), consumed: fm(cur.nodes[target].consumed) })}</p>}
        {err && <p role="alert" className="mt-3 text-sm text-deny">{err}</p>}
        <div className="mt-4 flex flex-wrap gap-2"><Button onClick={run}>{t("Simulate")}</Button>{(res || target) && <Button variant="secondary" onClick={reset}>{t("Reset")}</Button>}</div>
      </Panel>
    </Section>

    {res && <WhatIfResult sim={res.sim} frozenAt={res.frozenAt} lbl={lbl} name={name} />}
  </>);
}

function WhatIfResult({ sim, frozenAt, lbl, name }: { sim: Simulation; frozenAt: number; lbl: (id: string, a?: TwinAnalysis) => string; name: (id: string) => string }) {
  const { t } = useT(); const d = sim.diff; const C = sim.current, S = sim.simulated;
  const delta = d.exposure_delta_cents;
  const side = (title: string, x: TwinAnalysis, tone: "neutral" | "accent") => (
    <Panel className={tone === "accent" ? "border-dashed" : ""}>
      <div className="eyebrow mb-3 text-fg-subtle">{title}</div>
      <Metric label={t("Remaining exposure")} value={brl(x.totals.exposure.cents)} hint={x.totals.exposure.partial ? t("partial") : undefined} />
      <dl className="mt-4">
        <Row k={t("Active mandates")}>{x.order.filter((id) => x.nodes[id].status === "active").length}</Row>
        <Row k={t("Agents with active authority")}>{x.totals.agents_with_authority}</Row>
        <Row k={t("Consumed")}>{brl(x.totals.consumed.cents)}</Row>
      </dl>
    </Panel>);
  return (<>
    <div className="mb-6"><Callout tone="accent" title={t("Hypothetical result: nothing was changed")}>
      {t("This is a simulation on a copy of the session as of {time}. No mandate was revoked, no limit was changed, and no evidence was written. It is not a mitigation that was performed.", { time: when(new Date(frozenAt).toISOString()) })}
    </Callout></div>
    <MetricRow cols={3}>
      <Metric label={t("Exposure now")} value={brl(d.exposure_before.cents)} />
      <Metric label={t("Exposure in the simulation")} value={brl(d.exposure_after.cents)} />
      <Metric label={t("Difference")} tone={delta && delta < 0 ? "allow" : "neutral"} value={delta === null ? t("Unavailable") : delta === 0 ? brl(0) : `− ${brl(-delta)}`} hint={delta === null ? t("One side is partial, so the difference cannot be stated exactly.") : delta === 0 ? t("The restriction does not reduce the total, because a broader budget still covers it.") : undefined} />
    </MetricRow>
    {d.consumed_above_new_cap_cents > 0 && <p className="mt-4 text-sm text-review">{t("Already consumed {amount} above the new limit. History is not rewritten: the remaining budget becomes zero.", { amount: brl(d.consumed_above_new_cap_cents) })}</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-2">{side(t("Current state"), C, "neutral")}{side(t("Simulated state"), S, "accent")}</div>

    <Section title={t("Affected entities")} className="mt-8">
      {d.affected_mandates.length === 0 && d.affected_agents.length === 0 ? <p className="text-sm text-fg-muted">{t("No entity changes in this simulation.")}</p> : (<>
        <ul className="divide-y divide-line">{d.affected_mandates.map((m) => (
          <li key={m.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 font-medium">{lbl(m.id, C)}</span>
              <span className="flex flex-wrap items-center gap-2"><StatusPill s={m.before} /><span aria-hidden>→</span><span className="sr-only">{t("becomes")}</span><StatusPill s={m.after} /></span></div>
            <div className="mt-1 text-sm tabular-nums text-fg-muted">{t("Open {before} → {after}", { before: fm(m.chain_before), after: fm(m.chain_after) })}</div>
            {m.path.length > 1 && <div className="mt-1 text-xs text-fg-subtle">{t("Authority path")}: {m.path.map((p) => name(C.nodes[p].agent_id)).join(" → ")}</div>}
          </li>))}</ul>
        {d.affected_agents.length > 0 && <div className="mt-6"><h3 className="text-sm font-semibold">{t("Agents")}</h3>
          <ul className="mt-2 divide-y divide-line">{d.affected_agents.map((x) => <li key={x.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm tabular-nums"><span>{name(x.id)}</span><span className="text-fg-muted">{brl(x.before.cents)} → <span className="font-semibold text-fg">{brl(x.after.cents)}</span></span></li>)}</ul></div>}
      </>)}
    </Section>
  </>);
}
